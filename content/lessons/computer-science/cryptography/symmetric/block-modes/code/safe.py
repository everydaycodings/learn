# Day-to-day use: seal and open a record with AES-256-GCM.  pip install cryptography
import os
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

# @step key
# In production the key comes from a KMS or secret manager, never from source code.
key = AESGCM.generate_key(bit_length=256)  # @note 32 random bytes from the operating system. This is the only secret.
aead = AESGCM(key)
# @end

# @step seal
def seal(record_id: bytes, plaintext: bytes) -> bytes:
    nonce = os.urandom(12)  # @note A fresh random nonce for every message. Reusing one with the same key breaks GCM.
    return nonce + aead.encrypt(nonce, plaintext, record_id)  # @note The record id is authenticated, not encrypted. Output is nonce || ciphertext || 16-byte tag.
# @end

# @step open
def open_sealed(record_id: bytes, blob: bytes) -> bytes:
    if len(blob) < 12 + 16:  # @note Reject truncated input before touching it. A short blob cannot hold a full tag.
        raise InvalidTag()
    return aead.decrypt(blob[:12], blob[12:], record_id)  # @note The tag is checked first. The library never returns unverified plaintext.
# @end

blob = seal(b"record:7", b"PAY 100 TO ALICE")
print("opened:", open_sealed(b"record:7", blob).decode())

# @step tamper
forged = bytearray(blob)
forged[14] ^= 1  # @note Flip one bit of the ciphertext.
for rid, data in [(b"record:7", bytes(forged)), (b"record:8", blob)]:  # @note A flipped bit, and a valid blob moved to another record. Both fail.
    try:
        open_sealed(rid, data)
    except InvalidTag:  # @note One exception for every failure, so callers cannot tell which check failed.
        print("tampered: rejected")
# @end
