# Read a version 1 tenc box and work out which blocks of a protected range the 'cbcs' pattern encrypts.
TENC = bytes.fromhex("0000003174656e6301000000001901007c745cac571cf7d74128e25c83c9a84e106c0e4b9d27a5f1830be2d4c7a951368f")


# @step parse
def parse_tenc(b):  # b is the payload, after the 8-byte box header
    if len(b) < 24:
        raise ValueError(f"tenc is {len(b)} bytes, needs at least 24")
    if b[0] > 1:
        raise ValueError(f"tenc version {b[0]} is not 0 or 1")
    crypt, skip = b[5] >> 4, b[5] & 15  # @note Version 1 keeps the pattern in one byte: crypt_byte_block in the high 4 bits, skip_byte_block in the low 4 bits. 0x19 is 1 and 9.
    protected, iv_size, kid, rest = b[6], b[7], b[8:24].hex(), b[24:]
    if iv_size not in (0, 8, 16):
        raise ValueError(f"per-sample IV size {iv_size} is not 0, 8 or 16")
    constant = None
    if protected == 1 and iv_size == 0:  # @note No IV per sample: one constant IV for the whole track follows the key ID, with its own size byte.
        if not rest:
            raise ValueError("per-sample IV size is 0 but there is no constant IV size")
        if rest[0] not in (8, 16):
            raise ValueError(f"constant IV size {rest[0]} is not 8 or 16")
        if len(rest) != 1 + rest[0]:
            raise ValueError(f"constant IV size is {rest[0]} but {len(rest) - 1} IV bytes follow")
        constant = rest[1:].hex()
    return crypt, skip, protected, iv_size, kid, constant
# @end


# @step runs
def runs(size, crypt, skip):
    if crypt == 0 and skip > 0:
        raise ValueError(f"pattern {crypt}:{skip} would encrypt nothing")
    blocks = size // 16  # @note Only whole 16-byte blocks are encrypted. The partial block at the end, size % 16 bytes, stays clear.
    if skip == 0:  # @note A pattern with no skip, such as 0:0 or 10:0, encrypts every whole block.
        return [(0, blocks * 16)] if blocks else []
    return [(b * 16, min(b + crypt, blocks) * 16) for b in range(0, blocks, crypt + skip)]
# @end


# @step show
def describe(size, crypt, skip, note=""):
    spans = " ".join(f"{a}-{b}" for a, b in runs(size, crypt, skip)) or "nothing"
    print(f"{size} bytes at {crypt}:{skip}{note}: encrypt {spans}, partial block at the end: {size % 16} bytes")


payload = TENC[8:]
crypt, skip, protected, iv_size, kid, constant = parse_tenc(payload)
print(f"tenc version 1, pattern {crypt}:{skip}, protected {protected}, per-sample IV size {iv_size}")
print("  key ID", kid)
print("  constant IV", constant)
describe(407, crypt, skip)
describe(176, 2, 3)
describe(165, 0, 0, ", no subsamples")
describe(21, crypt, skip)
describe(15, crypt, skip)
try:
    runs(100, 0, 9)
except ValueError as e:
    print("pattern 0:9: refused:", e)
for name, bad in [
    ("no constant IV", payload[:24]),
    ("constant IV size 12", payload[:24] + bytes([12]) + payload[25:37]),
    ("constant IV cut short", payload[:30]),
    ("version 2", bytes([2]) + payload[1:]),
]:
    try:
        parse_tenc(bad)
    except ValueError as e:
        print(f"{name}: refused: {e}")
# @end
