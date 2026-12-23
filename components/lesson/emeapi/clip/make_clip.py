# Makes the tiny Clear Key demo clip: a 2 second VP9 test pattern in a fragmented MP4, encrypted with the 'cenc' scheme.
# One-off script (needs ffmpeg and python3 with `cryptography`). ffmpeg does not write senc for VP9 fragments, so the CENC boxes are written here.
# Run: python3 make_clip.py   (writes clip.mp4 and clip-data.ts next to this file)
import base64, os, struct, subprocess, tempfile
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

KID = bytes.fromhex("7c745cac571cf7d74128e25c83c9a84e")
KEY = bytes.fromhex("8a2f2a112c8b2bb32350df1dc6e93ae1")
COMMON = bytes.fromhex("1077efecc0b24d02ace33c1e52e2fb4b")  # W3C common system ID
here = os.path.dirname(os.path.abspath(__file__))

def box(t, body): return struct.pack(">I4s", 8 + len(body), t) + body
def full(t, ver, flags, body): return box(t, struct.pack(">I", ver << 24 | flags) + body)

def parse(b, o, e):
    while o < e:
        s, t = struct.unpack(">I4s", b[o:o + 8])
        yield t, o, s
        o += s

plain = tempfile.mktemp(suffix=".mp4")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=160x90:rate=10:duration=2",
                "-c:v", "libvpx-vp9", "-b:v", "40k", "-g", "10", "-pix_fmt", "yuv420p", "-an",
                "-movflags", "frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", plain], check=True)
d = open(plain, "rb").read()
os.remove(plain)

out = bytearray()
counter = 0
for t, o, s in parse(d, 0, len(d)):
    if t == b"moov":
        # turn the vp09 sample entry into encv with a sinf box, and add a pssh box to moov
        m = bytearray(d[o:o + s])
        i = m.find(b"vp09") - 4
        es = struct.unpack(">I", m[i:i + 4])[0]
        entry = bytes(m[i:i + es])
        sinf = box(b"sinf", box(b"frma", b"vp09") + full(b"schm", 0, 0, b"cenc" + struct.pack(">I", 0x10000)) +
                   box(b"schi", full(b"tenc", 0, 0, bytes([0, 0, 1, 8]) + KID)))
        new = struct.pack(">I", 8 + len(entry) - 8 + len(sinf)) + b"encv" + entry[8:] + sinf
        pssh = full(b"pssh", 1, 0, COMMON + struct.pack(">I", 1) + KID + struct.pack(">I", 0))
        body = bytes(m[8:i]) + new + bytes(m[i + es:])
        # fix enclosing box sizes by rebuilding sizes along the path: moov > trak > mdia > minf > stbl > stsd
        grow = len(new) - es
        for name in (b"stsd", b"stbl", b"minf", b"mdia", b"trak", b"moov"):
            j = body.find(name) - 4 if name != b"moov" else -1
            if name != b"moov":
                sz = struct.unpack(">I", body[j:j + 4])[0] + grow
                body = body[:j] + struct.pack(">I", sz) + body[j + 4:]
        out += struct.pack(">I", 8 + len(body) + len(pssh)) + b"moov" + body + pssh
    elif t == b"moof":
        moof = d[o:o + s]
        traf_o = moof.find(b"traf") - 4
        trun_o = moof.find(b"trun") - 4
        tr = moof[trun_o + 8:trun_o + struct.unpack(">I", moof[trun_o:trun_o + 4])[0]]
        flags = struct.unpack(">I", tr[:4])[0] & 0xFFFFFF
        n = struct.unpack(">I", tr[4:8])[0]
        p = 8
        data_off = None
        if flags & 1: data_off = struct.unpack(">i", tr[p:p + 4])[0]; p += 4
        if flags & 4: p += 4
        sizes = []
        for _ in range(n):
            if flags & 0x100: p += 4
            if flags & 0x200: sizes.append(struct.unpack(">I", tr[p:p + 4])[0]); p += 4
            if flags & 0x400: p += 4
            if flags & 0x800: p += 4
        mdat = d[o + s:o + s + struct.unpack(">I", d[o + s:o + s + 4])[0]]
        payload = mdat[8:]
        enc, ivs, pos = bytearray(), [], 0
        for sz in sizes:
            iv = struct.pack(">Q", counter); counter += 1
            ivs.append(iv)
            c = Cipher(algorithms.AES(KEY), modes.CTR(iv + bytes(8))).encryptor()
            enc += c.update(payload[pos:pos + sz]) + c.finalize(); pos += sz
        senc = full(b"senc", 0, 0, struct.pack(">I", n) + b"".join(ivs))
        saiz = full(b"saiz", 0, 0, bytes([8]) + struct.pack(">I", n))
        saio = full(b"saio", 0, 0, struct.pack(">II", 1, 0))  # the offset is filled in below
        add = len(saiz) + len(saio) + len(senc)
        traf_size = struct.unpack(">I", moof[traf_o:traf_o + 4])[0] + add
        new_moof_size = s + add
        # saio offset: from the start of moof (default-base-is-moof) to the first IV, inside senc after its 8+4+4 byte header
        base_traf = moof[traf_o + 8:traf_o + struct.unpack(">I", moof[traf_o:traf_o + 4])[0]]
        # moof = [8 header][mfhd][traf]: the first IV sits at 8 + len(mfhd) + 8 + len(base_traf) + len(saiz) + len(saio) + 16
        mfhd_len = traf_o - 8
        first_iv = 8 + mfhd_len + 8 + len(base_traf) + len(saiz) + len(saio) + 16
        saio = full(b"saio", 0, 0, struct.pack(">II", 1, first_iv))
        new_traf = struct.pack(">I", traf_size) + b"traf" + base_traf + saiz + saio + senc
        # trun data offset moves by the added bytes
        new_traf = bytearray(new_traf)
        k = new_traf.find(b"trun") - 4 + 8 + 8
        new_traf[k:k + 4] = struct.pack(">i", data_off + add)
        out += struct.pack(">I", new_moof_size) + b"moof" + moof[8:traf_o] + bytes(new_traf)
        out += struct.pack(">I", 8 + len(enc)) + b"mdat" + bytes(enc)
    elif t in (b"mdat", b"mfra"):
        continue
    else:
        out += d[o:o + s]
open(os.path.join(here, "clip.mp4"), "wb").write(out)
b64 = base64.b64encode(bytes(out)).decode()
open(os.path.join(here, "clip-data.ts"), "w").write(
    "// Generated by clip/make_clip.py: a 2 second made-up VP9 test pattern, 'cenc'-encrypted with the course key. Not the film.\n"
    f'export const CLIP_B64 = "{b64}"\n')
print(len(out), "bytes")
