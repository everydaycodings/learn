# Session keys: two direction keys and a nonce base from one shared secret, with the `cryptography` package's HKDF.
import hashlib
import hmac

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

SECRET = bytes.fromhex("9f2e7c41d0b86a35e1f4083c7a95d2b64c81e07fa3592d6bb0c4178e3a5f9d02")  # the 32 bytes both sides agreed on
SALT = b"salt-8e31c2a7d4"  # public; in real use fresh and random, or the handshake's own values

# @step library
def derive(secret, salt, label, length):
    return HKDF(algorithm=hashes.SHA256(), length=length, salt=salt, info=label).derive(secret)  # @note The library does extract and expand. The label (info) says what the bytes are for.

def session_keys(secret):
    return (
        derive(secret, SALT, b"example v1 client to server key", 32),  # @note One label per job: the client's sending key,
        derive(secret, SALT, b"example v1 server to client key", 32),  # @note the server's sending key,
        derive(secret, SALT, b"example v1 nonce base", 12),  # @note and 12 bytes to build nonces from.
    )

# @end

# @step derive
c2s, s2c, nonce = session_keys(SECRET)
print("c2s                      :", c2s.hex())
print("s2c                      :", s2c.hex())
print("nonce base               :", nonce.hex())
# @end

# @step agree
server_c2s, server_s2c, server_nonce = session_keys(bytes(SECRET))  # @note The other side has its own copy of the secret and runs the same code. Nothing else is sent.
print("other side agrees        :", "yes" if (server_c2s, server_s2c, server_nonce) == (c2s, s2c, nonce) else "no")
print("c2s equals s2c           :", "yes" if c2s == s2c else "no")  # @note Different labels, so the two directions never share a key.
# @end

# @step reflect
def tag(key, msg):
    return hmac.new(key, msg, hashlib.sha256).digest()

def accepts(key, msg, t):
    return hmac.compare_digest(tag(key, msg), t)

msg = b"pay=100&to=alice"
sent = tag(c2s, msg)  # @note The client's message, sealed with the client's sending key. An attacker records it and sends it back to the client.
print("reflected, one key       :", "accepted" if accepts(c2s, msg, sent) else "rejected")  # @note If one key served both directions, the client would check it with that key and accept its own message.
print("reflected, two keys      :", "accepted" if accepts(s2c, msg, sent) else "rejected")  # @note The client checks incoming messages with the server's key, so its own seal fails.
# @end

# @step wrong
flipped = bytes([SECRET[0] ^ 1]) + SECRET[1:]  # @note One bit of the secret changed.
w = session_keys(flipped)
print("one bit flipped, all differ:", "yes" if all(a != b for a, b in zip(w, (c2s, s2c, nonce))) else "no")
# @end

# @step files
MAIN = bytes.fromhex("c3a1f07d52e9b68410dc9a2f7be3145d8e60a9c7f2b4351d0e8a6c93b7f2d541")
SALT_A = bytes.fromhex("1d4be07a93c52f68a0e1b7d34c9f5028")
SALT_B = bytes.fromhex("e8f25a0c71b39d46c2a8e5f01b7d3694")
key_a = derive(MAIN, SALT_A, b"file key v1", 32)  # @note A fresh key for each file: the main key, a random salt stored beside the file, and a fixed label.
key_b = derive(MAIN, SALT_B, b"file key v1", 32)
print("file key A               :", key_a.hex())
print("file key B               :", key_b.hex())
print("file A again             :", "same key" if derive(MAIN, SALT_A, b"file key v1", 32) == key_a else "different")  # @note Opening the file later: read the salt, derive again.
# @end
