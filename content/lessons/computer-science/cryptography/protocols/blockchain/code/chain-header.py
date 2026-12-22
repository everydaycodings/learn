# Recompute the hash of the first Bitcoin block (block 0, the "genesis block") from its 80-byte header. Standard library only.
# Layout: https://developer.bitcoin.org/reference/block_chain.html#block-headers (hashes in internal byte order, other numbers little-endian).
# Values: https://blockstream.info/api/block/000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f
import hashlib

VERSION = 1
PREV = "0" * 64
MERKLE_ROOT = "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b"
TIME = 1231006505  # seconds since 1 January 1970, UTC
BITS = 0x1D00FFFF  # the target, in Bitcoin's short notation
NONCE = 2083236893
PUBLISHED = "000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f"

# @step header
def le32(n: int) -> bytes:
    return n.to_bytes(4, "little")  # @note Four bytes, the least significant first.

def header_bytes(version, prev, root, time, bits, nonce, reverse_root=True) -> bytes:
    r = bytes.fromhex(root)
    return le32(version) + bytes.fromhex(prev)[::-1] + (r[::-1] if reverse_root else r) + le32(time) + le32(bits) + le32(nonce)  # @note The two hashes are stored with their bytes in reverse order compared with how people write them.
# @end

# @step hash
def block_id(header: bytes) -> str:
    once = hashlib.sha256(header).digest()
    twice = hashlib.sha256(once).digest()  # @note SHA-256 applied to the SHA-256 of the header.
    return twice[::-1].hex()  # @note The digest is shown with its bytes reversed. That is why a valid hash starts with zeros when written out.
# @end

# @step target
def target_hex(bits: int) -> str:
    exponent, mantissa = bits >> 24, bits & 0xFFFFFF
    return (f"{mantissa:06x}" + "00" * (exponent - 3)).rjust(64, "0")  # @note The mantissa, then exponent - 3 zero bytes: 0x1d00ffff means ffff followed by 26 zero bytes.

def zero_bits(h: str) -> int:
    return 256 - int(h, 16).bit_length()
# @end

# @step run
header = header_bytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE)
ours = block_id(header)
target = target_hex(BITS)
print("header bytes        :", len(header))
print("header (hex)        :", header.hex())
print("SHA-256 twice, raw  :", hashlib.sha256(hashlib.sha256(header).digest()).hexdigest())
print("reversed (as shown) :", ours)
print("published hash      :", PUBLISHED)
print("matches published   :", "yes" if ours == PUBLISHED else "no")
print("target from bits    :", target)
print("hash at most target :", "yes" if ours <= target else "no")
print("leading zero bits   :", zero_bits(ours))
other = block_id(header_bytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE + 1))
print("nonce plus one      :", other[:12], "matches:", "yes" if other == PUBLISHED else "no", "meets target:", "yes" if other <= target else "no")
wrong = block_id(header_bytes(VERSION, PREV, MERKLE_ROOT, TIME, BITS, NONCE, reverse_root=False))
print("root not reversed   :", wrong[:12], "matches:", "yes" if wrong == PUBLISHED else "no")
# @end
