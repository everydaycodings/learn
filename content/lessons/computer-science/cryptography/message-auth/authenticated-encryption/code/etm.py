# Encrypt-then-MAC from two parts: AES-128-CTR for secrecy, HMAC-SHA-256 for the seal.  pip install cryptography
import hashlib
import hmac
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

# @step key
ENC_KEY = bytes(range(16))  # @note The encryption key. In real code it comes from a key store, and it is random.
MAC_KEY = b"mac-key-4f9a2c"  # @note A second, separate key for the seal. Never use one key for both jobs.
# @end

def ctr(data: bytes, nonce: bytes) -> bytes:
    iv = nonce + (1).to_bytes(4, "big")  # @note CTR starts from the 12-byte nonce followed by a 4-byte counter that starts at 1.
    c = Cipher(algorithms.AES(ENC_KEY), modes.CTR(iv)).encryptor()
    return c.update(data) + c.finalize()  # @note XOR with the keystream. Encrypting and decrypting are the same call.

# @step cover
def mac_input(header: bytes, nonce: bytes, ct: bytes) -> bytes:
    return header + nonce + ct + len(header).to_bytes(8, "big") + len(ct).to_bytes(8, "big")  # @note Everything the receiver will act on: the header, the nonce, the ciphertext and both lengths.

def tag_for(header: bytes, nonce: bytes, ct: bytes) -> bytes:
    return hmac.new(MAC_KEY, mac_input(header, nonce, ct), hashlib.sha256).digest()
# @end

# @step seal
def seal(header: bytes, nonce: bytes, plaintext: bytes):
    ct = ctr(plaintext, nonce)  # @note Encrypt first.
    return ct, tag_for(header, nonce, ct)  # @note Then seal what was sent, not what was meant. The tag is over the ciphertext.
# @end

# @step open
def open_sealed(header: bytes, nonce: bytes, ct: bytes, tag: bytes) -> bytes:
    if not hmac.compare_digest(tag_for(header, nonce, ct), tag):  # @note Check the seal first, with a comparison that takes the same time wherever the two differ.
        raise ValueError("rejected")
    return ctr(ct, nonce)  # @note Only now is it safe to decrypt. A forged message never reaches the cipher.
# @end

header = b"v1|row=17"
nonce = bytes(range(0x20, 0x2C))  # @note Fixed here so the output can be checked. In real code it is fresh for every message.
ct, tag = seal(header, nonce, b"PAY 100 TO ALICE")
print("header     :", header.decode())
print("nonce      :", nonce.hex())
print("ciphertext :", ct.hex())
print("tag        :", tag.hex())
print("opened     :", open_sealed(header, nonce, ct, tag).decode())

# @step tamper
edited = bytes([ct[0] ^ 1]) + ct[1:]  # @note Flip one bit of the ciphertext.
for label, h, c in [("edited ciphertext", header, edited), ("edited header    ", b"v1|row=42", ct)]:  # @note A flipped bit, and a different header over the same ciphertext. Both are covered by the tag.
    try:
        open_sealed(h, nonce, c, tag)
    except ValueError:
        print(label, ": rejected")
# @end
