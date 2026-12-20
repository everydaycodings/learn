# The same message encoded, hashed and encrypted with real libraries.  pip install cryptography
# (Do not save this next to a file called base64.py: Python would load that instead of its own base64 module.)
import base64, hashlib, os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag

message = b"Hi Bob"

# @step encode
encoded = base64.b64encode(message).decode()  # @note Encoding: a different spelling of the same bytes. There is no key anywhere.
decoded = base64.b64decode(encoded, validate=True)  # @note Anyone can undo it. validate=True refuses characters outside the alphabet instead of skipping them.
# @end

# @step hash
digest = hashlib.sha256(message).hexdigest()  # @note Hashing: 32 bytes written as 64 hex characters. There is no function that goes back.
# @end

# @step encrypt
def seal_with_nonce(key, nonce, plain):
    # Only the demo below calls this with a nonce it chose itself. Real code calls seal().
    return nonce + AESGCM(key).encrypt(nonce, plain, None)  # @note Returns nonce, then ciphertext, then a 16-byte tag. AES-GCM checks the tag when it decrypts.
# @end

# @step nonce
def seal(key, plain):
    return seal_with_nonce(key, os.urandom(12), plain)  # @note A fresh random 12-byte nonce for every message. This is the function real code uses.
# @end

# @step open
def unseal(key, blob):
    try:
        return AESGCM(key).decrypt(blob[:12], blob[12:], None)  # @note Needs the right key, and the tag must match, or it raises instead of returning anything.
    except InvalidTag:
        return None
# @end

# @step show
key = bytes(range(16))  # @note A demo key, printed on this page, so it protects nothing. Real keys come from a secure random generator.
fixed_nonce = bytes(11) + b"\x01"  # @note Fixed ONLY so the output below is the same every run. Never choose nonces like this in real code.
print("message    :", message.decode())
print("encoded    :", encoded)
print("decoded    :", decoded.decode(), "(no key needed)")
print("hashed     :", digest)
print("hash again :", "same" if hashlib.sha256(message).hexdigest() == digest else "different")
blob = seal_with_nonce(key, fixed_nonce, message)
print("encrypted  :", blob.hex())
print("right key  :", unseal(key, blob).decode())
print("wrong key  :", "rejected" if unseal(bytes(16), blob) is None else "opened")
print("two real seals differ :", "yes" if seal(key, message) != seal(key, message) else "no")
# @end
