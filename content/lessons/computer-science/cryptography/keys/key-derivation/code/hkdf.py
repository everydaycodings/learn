# HKDF-SHA-256 (RFC 5869) from scratch, on top of Python's own HMAC.
import hashlib
import hmac

HASH_LEN = 32  # SHA-256 makes 32 bytes

def hmac_sha256(key, msg):
    return hmac.new(key, msg, hashlib.sha256).digest()

# @step extract
def extract(salt, secret):
    return hmac_sha256(salt or bytes(HASH_LEN), secret)  # @note One HMAC. The salt is the HMAC key and the secret is the message. No salt means 32 zero bytes. The result, the PRK, is 32 bytes that look random.
# @end

# @step expand
def expand(prk, info, length):
    if length > 255 * HASH_LEN:
        raise ValueError("HKDF cannot make more than 255 blocks")  # @note The counter below is one byte and starts at 1, so 255 blocks of 32 bytes is the most there is.
    out, block = b"", b""
    for counter in range(1, -(-length // HASH_LEN) + 1):  # @note One block for every 32 bytes wanted, rounded up.
        block = hmac_sha256(prk, block + info + bytes([counter]))  # @note The previous block, the label, and a one-byte counter. The PRK is the HMAC key.
        out += block
    return out[:length]  # @note The last block is cut to fit. Asking for less never gives different bytes, only fewer.
# @end

# @step hkdf
def hkdf(secret, salt, info, length):
    return expand(extract(salt, secret), info, length)  # @note The whole function: concentrate, then stretch.
# @end

# @step check
def rfc_case(ikm, salt, info, length, want):
    return hkdf(bytes.fromhex(ikm), bytes.fromhex(salt), bytes.fromhex(info), length).hex() == want
# @end

# @step demo
print("rfc 5869 case 1 :", "ok" if rfc_case("0b" * 22, "000102030405060708090a0b0c", "f0f1f2f3f4f5f6f7f8f9", 42, "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865") else "WRONG")  # @note Published answers, so a typo in the code shows up here.
print("rfc 5869 case 3 :", "ok" if rfc_case("0b" * 22, "", "", 42, "8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8") else "WRONG")  # @note Case 3 has no salt and no info.
secret = bytes.fromhex("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02")  # @note Our running secret: the 32 bytes two sides agreed on.
salt = b"salt-8e31c2a7d4"
prk = extract(salt, secret)
print("prk     :", prk.hex())
print("c2s     :", expand(prk, b"example v1 client to server key", 32).hex())  # @note One label per job. Different labels give unrelated keys.
print("s2c     :", expand(prk, b"example v1 server to client key", 32).hex())
print("nonce   :", expand(prk, b"example v1 nonce base", 12).hex())
try:
    expand(prk, b"x", 255 * HASH_LEN + 1)
except ValueError:
    print("too long: refused")  # @note HKDF cannot stretch without limit.
# @end
