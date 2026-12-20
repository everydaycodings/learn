# SHA3-256: pad with suffix 0x06 and rate 136, XOR each block into the first 136 bytes of the state, stir it with keccak_f, and read the first 32 bytes.
# pad(msg, rate, suffix) and keccak_f(lanes) are written for you. A lane is an int here; byte i of a block goes into lane i // 8, shifted left by 8 * (i % 8).
def sha3_256(msg):
    rate = 136
    a = [0] * 25
    p = pad(msg, rate, 0x06)
    # for each block of `rate` bytes: XOR its bytes into a, then a = keccak_f(a)
    # finally read the first 32 bytes of a, least significant byte of each lane first, as hex
    return ""
