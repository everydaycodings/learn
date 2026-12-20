# HMAC-SHA-256 from scratch, on top of Python's own SHA-256.
import hashlib

BLOCK = 64  # SHA-256 reads its input 64 bytes at a time

# @step key
def key_block(key):
    if len(key) > BLOCK:  # @note A key longer than one block is hashed down to 32 bytes first.
        key = hashlib.sha256(key).digest()
    return key + bytes(BLOCK - len(key))  # @note Then zero bytes fill it up to exactly 64 bytes.
# @end

# @step pads
IPAD, OPAD = 0x36, 0x5C  # @note Two fixed bytes from the standard. They make the inner and outer keys differ.
def xor_with(block, pad):
    return bytes(b ^ pad for b in block)  # @note XOR every byte of the 64-byte key block with one pad byte.
# @end

def hmac_sha256(key, msg):
    block = key_block(key)
    # @step inner
    inner = hashlib.sha256(xor_with(block, IPAD) + msg).digest()  # @note First pass: hash (key XOR ipad) followed by the message.
    # @end
    # @step outer
    return hashlib.sha256(xor_with(block, OPAD) + inner).digest()  # @note Second pass: hash (key XOR opad) followed by the first result. This is the tag.
    # @end

# @step verify
def verify(key, msg, tag):
    expected = hmac_sha256(key, msg)  # @note The receiver makes the tag again from the message it received.
    diff = len(expected) ^ len(tag)
    for a, b in zip(expected, tag):
        diff |= a ^ b  # @note Collect every difference instead of stopping at the first, so the time does not reveal where they differ.
    return diff == 0
# @end

# @step demo
key = b"key-4f9a2c"
msg = b"pay=100&to=alice"
tag = hmac_sha256(key, msg)
print("tag      :", tag.hex())
rfc = hmac_sha256(b"Jefe", b"what do ya want for nothing?").hex()  # @note RFC 4231 test case 2.
print("rfc 4231 :", "ok" if rfc == "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843" else "WRONG")
print("genuine  :", "accepted" if verify(key, msg, tag) else "rejected")
print("changed  :", "accepted" if verify(key, b"pay=900&to=alice", tag) else "rejected")  # @note One character differs, so the tag no longer fits.
# @end
