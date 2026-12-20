# RSA-OAEP with the `cryptography` package:  pip install cryptography
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa

# @step keys
private_key = rsa.generate_private_key(public_exponent=65537, key_size=3072)  # @note 3072-bit modulus, and the public exponent 65537 that nearly everyone uses. Generation picks two random 1536-bit primes.
public_key = private_key.public_key()  # @note The half you can hand to anyone.
oaep = padding.OAEP(mgf=padding.MGF1(algorithm=hashes.SHA256()), algorithm=hashes.SHA256(), label=None)  # @note OAEP padding with SHA-256 for both the hash and its mask function. Name both sides the same way when you decrypt.
# @end

message = b"attack at dawn"  # @note RSA locks only a short message: at most 3072/8 - 2*32 - 2 = 318 bytes here. Real systems lock a random key, not a document.

# @step encrypt
ciphertext = public_key.encrypt(message, oaep)  # @note Needs only the public key. OAEP adds fresh random bytes first, so every run gives a different result.
print("ciphertext bytes:", len(ciphertext))  # @note Always as long as the modulus: 384 bytes for 3072 bits.
# @end

# @step decrypt
print("decrypted:", private_key.decrypt(ciphertext, oaep).decode())  # @note Needs the private key. Unlocking undoes the power, then OAEP checks its own structure.
# @end

# @step fresh
again = public_key.encrypt(message, oaep)  # @note The same message under the same key...
print("same ciphertext twice:", ciphertext == again)  # @note ...gives a different ciphertext. Textbook RSA would give an identical one.
# @end

# @step tamper
forged = bytearray(ciphertext)
forged[10] ^= 1  # @note Flip one bit of the ciphertext.
try:
    private_key.decrypt(bytes(forged), oaep)
except ValueError:  # @note The library raises one error for every kind of failure, so the caller cannot tell which check failed.
    print("tampered: rejected")  # @note Never tell the sender why. Different messages for different failures are what padding oracle attacks feed on.
# @end
