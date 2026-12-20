# X25519 key agreement with the `cryptography` package, then a session key made with HKDF-SHA-256.
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

# @step generate
alice = X25519PrivateKey.generate()  # @note A fresh secret from the operating system's random generator. A new one for every connection.
bob = X25519PrivateKey.generate()  # @note Bob does the same on his side.
alice_public = alice.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)  # @note 32 bytes. This is the only thing Alice sends.
bob_public = bob.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)  # @note 32 bytes from Bob.
# @end

# @step exchange
alice_secret = alice.exchange(X25519PublicKey.from_public_bytes(bob_public))  # @note Alice's secret times Bob's public value. The library raises an error if the result is all zeros.
bob_secret = bob.exchange(X25519PublicKey.from_public_bytes(alice_public))  # @note Bob's secret times Alice's public value gives the same 32 bytes.
print("agreed:", str(alice_secret == bob_secret).lower())
# @end

# @step derive
def session_key(secret, alice_public, bob_public):
    return HKDF(
        algorithm=hashes.SHA256(),
        length=32,  # @note 32 bytes is the size of an AES-256 or ChaCha20 key.
        salt=None,
        info=b"dh lesson v1" + alice_public + bob_public,  # @note A label, plus both public values, so the key is tied to this exact exchange.
    ).derive(secret)  # @note Never use the raw shared secret as a key. Always run it through a key derivation function.

key = session_key(alice_secret, alice_public, bob_public)
print("same key:", str(key == session_key(bob_secret, alice_public, bob_public)).lower(), "length:", len(key))
# @end

# @step reject
try:
    alice.exchange(X25519PublicKey.from_public_bytes(bytes(32)))  # @note A hostile "public value" of 32 zero bytes. It has tiny order, so the result would be all zeros whatever Alice's secret is.
    print("rejected: false")
except ValueError:
    print("rejected: true")  # @note The library refuses. If yours does not, check the result yourself and abort when every byte is zero.
# @end
