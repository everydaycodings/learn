# PBKDF2-HMAC-SHA-256 from scratch (RFC 8018 section 5.2), on top of the language's own HMAC.
import hashlib
import hmac

# @step prf
def prf(password: bytes, data: bytes) -> bytes:
    return hmac.new(password, data, "sha256").digest()  # @note The "pseudo-random function": HMAC-SHA-256 keyed with the password. 32 bytes out. It is the only hash call in the whole algorithm.
# @end

# @step block
def block(password: bytes, salt: bytes, iterations: int, index: int) -> bytes:
    u = prf(password, salt + index.to_bytes(4, "big"))  # @note U1: the salt followed by the block number as 4 bytes. Different blocks start from different inputs.
    t = bytearray(u)  # @note T starts as U1 and collects every later U by XOR.
    for _ in range(iterations - 1):  # @note U1 was the first iteration, so iterations minus one more remain.
        u = prf(password, u)  # @note Each U is the HMAC of the one before. This chain cannot be run in parallel: you need U2 to get U3.
        t = bytearray(a ^ b for a, b in zip(t, u))  # @note XOR mixes every U into the answer, so the result depends on every step of the chain.
    return bytes(t)
# @end

# @step derive
def pbkdf2(password: bytes, salt: bytes, iterations: int, length: int) -> bytes:
    out = b""
    index = 1  # @note Block numbers start at 1, not 0.
    while len(out) < length:  # @note One block is 32 bytes. Asking for 64 bytes costs twice the work.
        out += block(password, salt, iterations, index)
        index += 1
    return out[:length]  # @note Cut the last block to the length asked for.
# @end

# @step check
RFC_7914 = "55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783"
alice_salt = bytes.fromhex("5b1e0c7a9d3f42e8a6c1b07d94e2f358")  # @note Alice's salt from the salting lesson, so the numbers match.
mine = pbkdf2(b"hunter2", alice_salt, 1000, 32)
print("rfc 7914 c=1  :", "ok" if pbkdf2(b"passwd", b"salt", 1, 64).hex() == RFC_7914 else "WRONG")  # @note The published test vector from RFC 7914 section 11.
print("alice, 1000   :", mine.hex())
print("library agrees:", mine == hashlib.pbkdf2_hmac("sha256", b"hunter2", alice_salt, 1000, 32))  # @note Always check your own version against a library. Never ship your own.
# @end
