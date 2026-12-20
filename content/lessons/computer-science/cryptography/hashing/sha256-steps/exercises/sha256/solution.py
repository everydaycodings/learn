def sha256(msg):
    padded = pad(msg)
    H = list(H0)
    for i in range(0, len(padded), 64):
        w = []
        for j in range(16):
            o = i + 4 * j
            w.append(int.from_bytes(bytes(padded[o:o + 4]), "big"))
        H = compress(H, w)
    out = []
    for x in H:
        out += list(x.to_bytes(4, "big"))
    return out
