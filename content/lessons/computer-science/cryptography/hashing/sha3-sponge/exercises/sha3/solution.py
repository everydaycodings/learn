def sha3_256(msg):
    rate = 136
    a = [0] * 25
    p = pad(msg, rate, 0x06)
    for off in range(0, len(p), rate):
        for i in range(rate):
            a[i // 8] ^= p[off + i] << (8 * (i % 8))
        a = keccak_f(a)
    return b"".join(v.to_bytes(8, "little") for v in a)[:32].hex()
