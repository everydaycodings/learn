# Package and lock three tiny samples: the boxes a packager writes (tenc, pssh) and one media segment (moof with senc, saiz, saio, then mdat).
import struct
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

KID = bytes.fromhex("7c745cac571cf7d74128e25c83c9a84e")  # made up for this course
KEY = bytes.fromhex("8a2f2a112c8b2bb32350df1dc6e93ae1")
IV0 = 0x9F3B7A1C52D0E468  # the first sample's IV; every sample after it gets one more
COMMON_SYSTEM_ID = bytes.fromhex("1077efecc0b24d02ace33c1e52e2fb4b")  # the system ID for "any player"
SAMPLES = [b"the lamp turns slowly", b"one flash every 10s", b"keeper climbs 92 steps"]

# @step boxes
def u32(n):
    return struct.pack(">I", n)

def box(kind, *parts):
    body = b"".join(parts)
    return u32(8 + len(body)) + kind + body  # @note A box is a 32-bit size (header included), a 4-letter type, then the body.

def full_box(kind, version, flags, *parts):
    return box(kind, bytes([version, flags >> 16, (flags >> 8) & 255, flags & 255]), *parts)  # @note Most boxes begin with one byte of version and three bytes of flags.
# @end

# @step iv
def iv_for(i):
    return struct.pack(">Q", (IV0 + i) & 0xFFFFFFFFFFFFFFFF)  # @note One more for each sample. The rule is only that no IV repeats under one key.
# @end

# @step encrypt
def lock(sample, iv):
    counter = iv + bytes(8)  # @note The 16-byte counter block: the 8-byte IV, then an 8-byte block counter that starts at 0 for every sample.
    c = Cipher(algorithms.AES(KEY), modes.CTR(counter)).encryptor()
    return c.update(sample) + c.finalize()  # @note Counter mode makes a keystream and XORs it in: same length out as in, and the same call unlocks it.
# @end

# @step protection
tenc = full_box(b"tenc", 0, 0, bytes([0, 0, 1, 8]), KID)  # @note is_protected 1, per-sample IV size 8, then the key ID. A player reads the key ID from here.
pssh = full_box(b"pssh", 1, 0, COMMON_SYSTEM_ID, u32(1), KID, u32(0))  # @note Version 1 lists key IDs itself. System ID, one key ID, no system data: enough for Clear Key.
# @end

# @step segment
def segment(locked, ivs):
    def make(data_offset, iv_offset):
        trun = full_box(b"trun", 0, 0x701, u32(len(locked)), u32(data_offset),
                        *[u32(1000) + u32(len(s)) + u32(0x02000000 if i == 0 else 0x01010000) for i, s in enumerate(locked)])  # @note Per sample: duration, size, flags (the first is a keyframe).
        saiz = full_box(b"saiz", 0, 0, bytes([0]), u32(len(ivs)), bytes(len(iv) for iv in ivs))
        saio = full_box(b"saio", 0, 0, u32(1), u32(iv_offset))
        senc = full_box(b"senc", 0, 0, u32(len(ivs)), *ivs)  # @note Sample auxiliary info: here only the 8-byte IV of each sample.
        traf = box(b"traf", full_box(b"tfhd", 0, 0x020000, u32(1)), full_box(b"tfdt", 0, 0, u32(0)), trun, saiz, saio, senc)
        return box(b"moof", full_box(b"mfhd", 0, 0, u32(1)), traf), trun, saiz, saio, senc

    size = len(make(0, 0)[0])  # @note The moof's size does not depend on the offsets, so measure it first, then fill them in.
    iv_start = size - len(make(size + 8, 0)[4]) + 16  # the first IV sits after senc's header, version and count: 8 + 4 + 4 bytes
    moof, trun, saiz, saio, senc = make(size + 8, iv_start)  # @note trun's data offset counts from the start of the moof to the first byte after the mdat header. saio counts from the start of the moof to the first IV.
    return moof, trun, saiz, saio, senc, box(b"mdat", *locked), size + 8, iv_start
# @end

# @step show
ivs = [iv_for(i) for i in range(len(SAMPLES))]
locked = [lock(s, ivs[i]) for i, s in enumerate(SAMPLES)]
moof, trun, saiz, saio, senc, mdat, data_offset, iv_offset = segment(locked, ivs)
print(f"tenc {len(tenc)}: {tenc.hex()}")
print(f"pssh {len(pssh)}: {pssh.hex()}")
for i, s in enumerate(SAMPLES):
    print(f'sample {i}: iv {ivs[i].hex()} clear "{s.decode()}" locked {locked[i].hex()}')
for name, b in [("trun", trun), ("saiz", saiz), ("saio", saio), ("senc", senc), ("mdat", mdat)]:
    print(f"{name} {len(b)}: {b.hex()}")
print(f"segment {len(moof) + len(mdat)} bytes: moof {len(moof)}, mdat {len(mdat)}")
print(f"trun data offset {data_offset} = moof {len(moof)} + 8; saio offset {iv_offset} points at {moof[iv_offset:iv_offset + 8].hex()}")
print("unlocked: " + " | ".join(lock(s, ivs[i]).decode() for i, s in enumerate(locked)))  # @note The same function with the same IV gives the clear text back.
# @end
