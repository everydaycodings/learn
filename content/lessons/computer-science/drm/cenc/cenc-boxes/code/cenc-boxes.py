# Read the protection boxes of a CENC file: pssh, sinf (frma, schm, tenc) and senc, and refuse a senc that does not fit.
FILE = bytes.fromhex(
    "0000003470737368010000001077efecc0b24d02ace33c1e52e2fb4b000000017c745cac571cf7d74128e25c83c9a84e00000000"
    "0000005073696e660000000c66726d6161766331000000147363686d0000000063656e630001000000000028736368690000002074656e"
    "6300000000000001087c745cac571cf7d74128e25c83c9a84e"
    "0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000160005"
    "000000149f3b7a1c52d0e46a0002000500000015000500000015"
)
SIZES = [50, 52, 52]  # sample sizes, which a real player reads from the trun box
SIZES_BAD = bytes.fromhex("0000005273656e6300000002000000039f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e46900020005000000150005000000129f3b7a1c52d0e46a0002000500000015000500000015")
COUNT_BAD = bytes.fromhex("0000003c73656e6300000002000000029f3b7a1c52d0e46800020005000000150005000000139f3b7a1c52d0e4690002000500000016000500000014")


# @step boxes
def boxes(data, start, end):
    out = []
    while start < end:
        size = int.from_bytes(data[start:start + 4], "big")
        if size < 8 or start + size > end:  # @note A box that is too small or runs past its parent is damage, not data.
            raise ValueError("bad box size")
        out.append((data[start + 4:start + 8].decode(), start + 8, start + size))
        start += size
    return out
# @end


def uuid(b):
    h = b.hex()
    return f"{h[:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:]}"


# @step senc
def read_senc(data, iv_size, sizes):
    # senc is not self-describing: the IV size comes from tenc, the sample sizes from trun.
    (_, p, end), = boxes(data, 0, len(data))
    with_sub = data[p + 3] & 2 != 0  # @note Flag bit 2 says each entry has subsamples. Without it (audio) the whole sample is encrypted.
    count = int.from_bytes(data[p + 4:p + 8], "big")
    if count != len(sizes):
        raise ValueError(f"senc has {count} entries but the track has {len(sizes)} samples")
    o, entries = p + 8, []

    def need(n, i):
        if o + n > end:
            raise ValueError(f"sample {i}: senc ends {o + n - end} bytes too early")

    for i in range(count):
        need(iv_size, i)
        iv, o = data[o:o + iv_size], o + iv_size
        subs = []
        if with_sub:
            need(2, i)
            n, o = int.from_bytes(data[o:o + 2], "big"), o + 2
            need(6 * n, i)
            for _ in range(n):
                subs.append((int.from_bytes(data[o:o + 2], "big"), int.from_bytes(data[o + 2:o + 6], "big")))
                o += 6
            total = sum(c + e for c, e in subs)
            if total != sizes[i]:  # @note The ranges must tile the sample exactly. Any gap or overlap means the file is wrong, so stop.
                raise ValueError(f"sample {i}: subsamples cover {total} bytes, sample is {sizes[i]} bytes")
        entries.append((iv, subs))
    if o != end:
        raise ValueError(f"{end - o} bytes left over after {count} samples (is the IV size {iv_size} right?)")
    return entries
# @end


# @step walk
found = {}


def walk(data, start, end):
    for kind, p, e in boxes(data, start, end):
        if kind in ("sinf", "schi"):
            walk(data, p, e)  # @note sinf and schi are containers: look inside. The others are leaves.
        elif kind == "pssh":
            n = int.from_bytes(data[p + 20:p + 24], "big")  # @note Version 1 lists key IDs. Version 0 has no list, and then the data is all there is.
            print(f"pssh version {data[p]}, system {uuid(data[p + 4:p + 20])}, {n} key ID, {int.from_bytes(data[p + 24 + 16 * n:p + 28 + 16 * n], 'big')} data bytes")
            for k in range(n):
                print("  key ID", data[p + 24 + 16 * k:p + 40 + 16 * k].hex())
        elif kind == "frma":
            print("frma", data[p:e].decode())
        elif kind == "schm":
            print("schm", data[p + 4:p + 8].decode())
        elif kind == "tenc":
            found["iv_size"] = data[p + 7]  # @note One byte: how long each sample's IV is. senc needs it to know where one entry ends.
            print(f"tenc protected {data[p + 6]}, IV size {data[p + 7]}, key ID {data[p + 8:p + 24].hex()}")
        elif kind == "senc":
            found["senc"] = data[p - 8:e]


walk(FILE, 0, len(FILE))
entries = read_senc(found["senc"], found["iv_size"], SIZES)
print(f"senc {len(entries)} samples")
for i, (iv, subs) in enumerate(entries):
    print(f"  sample {i}: IV {iv.hex()}, subsamples " + " ".join(f"{c}+{e}" for c, e in subs))
for name, senc, ivs in [("sizes", SIZES_BAD, 8), ("iv", found["senc"], 16), ("count", COUNT_BAD, 8)]:
    try:
        read_senc(senc, ivs, SIZES)
    except ValueError as err:
        print(f"bad {name}: {err}")
# @end
