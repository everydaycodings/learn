# A stored record: version byte, key id, nonce, ciphertext and tag, sealed with AES-256-GCM.  pip install cryptography
import os
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

VERSION = 1  # @note The first byte of every record. When the format changes, old and new records can be told apart.

# @step key
# In production the keys come from a KMS or secret manager, never from source code.
KEYS = {7: AESGCM.generate_key(bit_length=256)}  # @note A key ring: key id to key. A new key gets a new id, so old records still open while new ones use the new key.
# @end

# @step seal
def seal(key_id: int, context: bytes, plaintext: bytes) -> bytes:
    header = bytes([VERSION, key_id])  # @note The header is stored in the open. It tells the reader how to open the record.
    nonce = os.urandom(12)  # @note A fresh random nonce for every record. Safe for up to 2^32 records per key.
    ct = AESGCM(KEYS[key_id]).encrypt(nonce, plaintext, header + context)  # @note The header and the context (which row this belongs to) are sealed too, though neither is encrypted.
    return header + nonce + ct  # @note Stored as header, nonce, ciphertext, tag. The library puts the 16-byte tag at the end of the ciphertext.
# @end

# @step open
def open_record(context: bytes, blob: bytes) -> bytes:
    if len(blob) < 2 + 12 + 16 or blob[0] != VERSION or blob[1] not in KEYS:  # @note Cheap checks first: long enough to hold a tag, a version we know, a key we have.
        raise ValueError("rejected")
    header, nonce, ct = blob[:2], blob[2:14], blob[14:]
    return AESGCM(KEYS[blob[1]]).decrypt(nonce, ct, header + context)  # @note The tag is checked before any plaintext is returned. The header and context must be exactly what was sealed.
# @end

blob = seal(7, b"row=17", b"PAY 100 TO ALICE")
print("blob length       :", len(blob))
print("opened            :", open_record(b"row=17", blob).decode())

# @step tamper
def tampered(label: str, context: bytes, data: bytes) -> None:
    try:
        open_record(context, data)
        print(f"{label:<18}: accepted")  # @note A failed attack would print rejected. This line is how you find out an attack worked.
    except (ValueError, InvalidTag):
        print(f"{label:<18}: rejected")

tampered("edited ciphertext", b"row=17", blob[:20] + bytes([blob[20] ^ 1]) + blob[21:])  # @note One flipped bit inside the ciphertext.
tampered("moved to row=42", b"row=42", blob)  # @note A valid record read as if it belonged to another row.
tampered("version set to 2", b"row=17", bytes([2]) + blob[1:])  # @note An unknown version is refused before any decryption.
tampered("key id set to 8", b"row=17", blob[:1] + bytes([8]) + blob[2:])  # @note A key id we do not hold.
tampered("replayed", b"row=17", blob)  # @note The same genuine record again. GCM cannot see that it is a copy: stopping replay is the job of your own data (a counter, a date).
# @end
print("two seals equal   :", str(seal(7, b"row=17", b"PAY 100 TO ALICE") == blob).lower())
