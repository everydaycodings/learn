# Ed25519 with the `cryptography` package:  pip install cryptography
# The seed is the private key of RFC 8032 section 7.1, test 1, so the public key can be checked against the RFC. Real keys come from a random generator.
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

SEED = bytes.fromhex("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")
message = b"pay Bob 5"

# @step key
private = Ed25519PrivateKey.from_private_bytes(SEED)  # @note The private key is 32 bytes. Ed25519 hashes it into the secret scalar and a second secret used to make nonces.
public = private.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)  # @note The public key is 32 bytes too: one curve point, packed.
print("public key       :", public.hex())
# @end

# @step sign
signature = private.sign(message)  # @note No hash to choose and no nonce to supply. Ed25519 hashes the message itself and derives the nonce from the key and the message.
print("signature        :", signature.hex())  # @note 64 bytes: the point R (32 bytes) and the number s (32 bytes).
print("signed twice, same bytes:", private.sign(message) == signature)  # @note The nonce is not random, so the signature is the same every time. That removes the risk of a bad random generator.
# @end

# @step verify
def check(public_bytes, sig, msg):
    try:
        Ed25519PublicKey.from_public_bytes(public_bytes).verify(sig, msg)  # @note Verify raises an error when the signature is bad. There is no boolean to forget to test.
        return True
    except InvalidSignature:
        return False

print("genuine message  :", check(public, signature, message))
# @end

# @step tamper
print("changed message  :", check(public, signature, b"pay Bob 50"))  # @note One more character and the check fails.
print("changed signature:", check(public, signature[:-1] + bytes([signature[-1] ^ 1]), message))  # @note One flipped bit in s fails it too.
# @end
