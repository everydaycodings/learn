# AES-256-GCM with the `cryptography` package:  pip install cryptography
import os
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

# @step key
# In production the key comes from a KMS or secret manager, never from source code.
key = AESGCM.generate_key(bit_length=256)  # @note 32 random bytes from the operating system's CSPRNG. This is the only secret in the program.
aead = AESGCM(key)  # @note Wraps the key in a ready-to-use AES-GCM object. Reuse it for many messages.
# @end

message = "transfer $100 to alice".encode()  # @note GCM works on bytes, so text is encoded as UTF-8 first.
aad = b"user:42"  # @note Associated data is authenticated but NOT encrypted. Binds the message to its context (who, which record).

# @step nonce
nonce = os.urandom(12)  # @note A fresh random 96-bit nonce for every message. Reusing a nonce with one key breaks GCM completely.
# @end

# @step encrypt
sealed = nonce + aead.encrypt(nonce, message, aad)  # @note encrypt() returns ciphertext plus the 16-byte tag. We prepend the nonce: nonce || ciphertext || tag.
print("sealed   :", sealed.hex())  # @note This is the whole package you store or send. The nonce is not secret, it only has to be unique.
# @end

# @step decrypt
plain = aead.decrypt(sealed[:12], sealed[12:], aad)  # @note Split the nonce off the front, then decrypt. The tag is checked before any plaintext is returned.
print("decrypted:", plain.decode())  # @note Same text we started with, and we know nobody altered it.
# @end

# @step tamper
forged = bytearray(sealed)  # @note A mutable copy, so we can play the attacker.
forged[15] ^= 1  # @note Flip a single bit inside the ciphertext.
try:
    aead.decrypt(bytes(forged[:12]), bytes(forged[12:]), aad)  # @note The tag no longer matches, so GCM refuses to decrypt at all.
except InvalidTag:  # @note The library raises InvalidTag for any forgery, wrong key, wrong AAD or wrong nonce.
    print("tampered : authentication failed")  # @note Never use the data after a failure. Reject the message and move on.
# @end
