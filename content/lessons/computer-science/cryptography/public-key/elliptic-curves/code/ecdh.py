# P-256 key agreement with the `cryptography` package:  pip install cryptography
# The private keys are the ones in RFC 5903 section 8.1, so the answer can be checked against the RFC. Real keys come from a random generator.
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization

CURVE = ec.SECP256R1()  # @note P-256, the curve NIST standardised. A name picks all its numbers: prime, a, b, the generator and its order.
ALICE = 0xC88F01F510D9AC3F70A292DAA2316DE544E9AAB8AFE84049C62A9C57862D1433
BOB = 0xC6EF9C5D78AE012A011164ACB397CE2088685D8F06BF9BE0B283AB46476BEE53

# @step keys
alice = ec.derive_private_key(ALICE, CURVE)  # @note The private key is just a number. The library hops the generator that many times to get the public point.
bob = ec.derive_private_key(BOB, CURVE)
fmt = (serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
alice_pub = alice.public_key().public_bytes(*fmt)  # @note The standard way to send a point: 04, then x and y as 32 bytes each, 65 bytes in all.
bob_pub = bob.public_key().public_bytes(*fmt)
print("alice public x:", alice_pub[1:33].hex())
print("bob public x  :", bob_pub[1:33].hex())
# @end

# @step agree
bob_key = ec.EllipticCurvePublicKey.from_encoded_point(CURVE, bob_pub)  # @note Loading a public key checks that the point is really on the curve, and the library refuses it if not.
alice_key = ec.EllipticCurvePublicKey.from_encoded_point(CURVE, alice_pub)
secret_a = alice.exchange(ec.ECDH(), bob_key)  # @note Alice hops Bob's point her private-key times. Only the x coordinate comes back, 32 bytes.
secret_b = bob.exchange(ec.ECDH(), alice_key)  # @note Bob does the same with Alice's point and lands on the same place.
print("alice secret  :", secret_a.hex())
print("bob secret    :", secret_b.hex())
print("match         :", secret_a == secret_b)
# @end

# @step validate
bad = bob_pub[:-1] + bytes([bob_pub[-1] ^ 1])  # @note Change the last bit of y. The point no longer lies on the curve.
try:
    ec.EllipticCurvePublicKey.from_encoded_point(CURVE, bad)
except ValueError:  # @note A good library throws here. Code that skips this check is open to the invalid-curve attack.
    print("off-curve     : rejected")
# @end
