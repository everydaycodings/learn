# A receiver that checks the tag before it decrypts or looks at padding, and has one error.  pip install cryptography
import hashlib
import hmac
from cryptography.hazmat.primitives import padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

# @step keys
ENC_KEY = bytes(range(16))  # @note The encryption key. In real code it comes from a key store, and it is random.
MAC_KEY = b"mac-key-4f9a2c"  # @note A second, separate key for the tag.
IV = bytes(range(16, 32))  # @note Fixed here so the output can be checked. In real code the IV is fresh and random for every message.
# @end

def aes_cbc(data: bytes, iv: bytes, encrypt: bool) -> bytes:
    c = Cipher(algorithms.AES(ENC_KEY), modes.CBC(iv))
    op = c.encryptor() if encrypt else c.decryptor()
    return op.update(data) + op.finalize()

# @step tag
def tag_for(iv: bytes, ct: bytes) -> bytes:
    return hmac.new(MAC_KEY, iv + ct, hashlib.sha256).digest()  # @note The tag covers the IV and the ciphertext, which are exactly the bytes the receiver is about to act on.
# @end

# @step seal
def seal_padded(padded: bytes) -> bytes:
    ct = aes_cbc(padded, IV, True)  # @note Encrypt first.
    return IV + ct + tag_for(IV, ct)  # @note Then tag what is sent. The wire is the IV, the ciphertext, then the 32-byte tag.

def seal(message: bytes) -> bytes:
    p = padding.PKCS7(128).padder()  # @note PKCS#7: add N bytes that each have the value N, so the length is a whole number of 16-byte blocks.
    return seal_padded(p.update(message) + p.finalize())
# @end

# @step open
def open_sealed(wire: bytes) -> bytes:
    if len(wire) < 64 or (len(wire) - 48) % 16 != 0:  # @note The shortest valid wire is IV 16 + one block 16 + tag 32. Anything else is refused before any cipher runs.
        raise ValueError("invalid message")
    iv, ct, tag = wire[:16], wire[16:-32], wire[-32:]
    if not hmac.compare_digest(tag_for(iv, ct), tag):  # @note The tag is checked first, with a comparison that takes the same time wherever the two differ.
        raise ValueError("invalid message")
    u = padding.PKCS7(128).unpadder()  # @note Only a message that passed the tag reaches the cipher and the padding check.
    try:
        return u.update(aes_cbc(ct, iv, False)) + u.finalize()
    except ValueError:
        raise ValueError("invalid message") from None  # @note Even bad padding gives the same words. The reason belongs in a private server log, never in the reply.
# @end

wire = seal(b"PAY 100 TO BOB")
print("ciphertext :", wire[16:-32].hex())
print("tag        :", wire[-32:].hex())
print("opened     :", open_sealed(wire).decode())

# @step cases
def flip(b: bytes, i: int) -> bytes:
    return b[:i] + bytes([b[i] ^ 1]) + b[i + 1:]

cases = [
    ("bit flipped in the ciphertext", flip(wire, 16)),  # @note Damage the ciphertext.
    ("bit flipped in the iv        ", flip(wire, 15)),  # @note Damage the IV. This is the byte that would turn the padding invalid if the tag did not cover it.
    ("tag cut short                ", wire[:-1]),
    ("empty input                  ", b""),
    ("not whole blocks             ", wire[:16] + wire[16:-32] + b"x" + wire[-32:]),
    ("zero blocks, valid tag       ", IV + tag_for(IV, b"")),  # @note Nothing to decrypt. The length rule refuses it, and a valid tag does not change that.
    ("bad padding, valid tag       ", seal_padded(b"PAY 100 TO BOB\x00\x00")),  # @note A sender who tags a message with broken padding. It still gets the one error.
]
for label, w in cases:
    try:
        open_sealed(w)
        print(label, ": opened")
    except ValueError as e:
        print(label, ":", e)
# @end
