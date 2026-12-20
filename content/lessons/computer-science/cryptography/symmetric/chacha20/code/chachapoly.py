# ChaCha20-Poly1305 with the `cryptography` package:  pip install cryptography
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305

# @step setup
# The test values from RFC 8439 section 2.8.2, so the output can be compared with the standard.
# In a real program the key comes from ChaCha20Poly1305.generate_key() and every message gets 12 fresh random bytes.
key = bytes(range(0x80, 0xA0))  # @note 32 bytes. The only secret in the program.
nonce = bytes.fromhex("070000004041424344454647")  # @note 12 bytes. Not secret, but it must never repeat under one key.
aad = bytes.fromhex("50515253c0c1c2c3c4c5c6c7")  # @note Associated data: sent in the clear but protected by the tag.
message = b"Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it."
aead = ChaCha20Poly1305(key)  # @note Wraps the key in a ready-to-use object.
# @end

# @step seal
sealed = aead.encrypt(nonce, message, aad)  # @note Returns the ciphertext with the 16-byte tag stuck on the end.
print("ciphertext:", sealed[:-16].hex())
print("tag:", sealed[-16:].hex())  # @note Poly1305 over the associated data and the ciphertext. RFC 8439 gives 1ae10b59...0691 for this input.
# @end

# @step open
print("opened:", aead.decrypt(nonce, sealed, aad).decode())  # @note Checks the tag first, and only then returns the message.
# @end

# @step tamper
forged = bytearray(sealed)
forged[0] ^= 1  # @note Flip one bit of the ciphertext.
try:
    aead.decrypt(nonce, bytes(forged), aad)
except InvalidTag:  # @note Any change to ciphertext, tag, nonce or associated data ends up here.
    print("tampered: rejected")
try:
    aead.decrypt(nonce, sealed, b"other")
except InvalidTag:
    print("wrong associated data: rejected")
# @end

# @step reuse
# The mistake. Two different messages sealed under the same key and the same nonce.
p1, p2 = b"meet me at the bridge at nine", b"the vault opens at midnight!!"
c1 = aead.encrypt(nonce, p1, b"")[:-16]  # @note Same key, same nonce: the same keystream is XORed into both messages.
c2 = aead.encrypt(nonce, p2, b"")[:-16]
x = bytes(a ^ b for a, b in zip(c1, c2))  # @note The keystream cancels. What is left is the first message XOR the second.
print("xor of ciphertexts equals xor of messages:", str(x == bytes(a ^ b for a, b in zip(p1, p2))).lower())
print("second message from the first:", bytes(a ^ b for a, b in zip(x, p1)).decode())  # @note Anyone who guesses or knows one message reads the other.
# @end
