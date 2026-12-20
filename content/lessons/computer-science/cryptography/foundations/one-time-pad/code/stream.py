# A short key stretched into a long keystream, with a tag that catches changes: AES-256-GCM from the `cryptography` package.
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

# @step setup
# The example key: 32 fixed bytes so every run prints the same numbers. A real key comes from os.urandom(32).
key = bytes(range(32))  # @note 32 bytes. This one short key covers a message of any length. A one-time pad would need a key as long as the message.
gcm = AESGCM(key)


class Sender:
    def __init__(self, sender_id: int):
        self.prefix = sender_id.to_bytes(4, "big")  # @note Four bytes that name this sender, so two senders sharing a key never build the same nonce.
        self.counter = 0

    def nonce(self) -> bytes:
        n = self.prefix + self.counter.to_bytes(8, "big")  # @note 12 bytes: sender, then a counter that only goes up.
        self.counter += 1  # @note Moves on before anything is sent. This counter lives in memory, so a restart would begin again at 0: real code saves the new value to disk before using the nonce.
        return n

    def seal(self, message: bytes):
        n = self.nonce()
        return n, gcm.encrypt(n, message, None)
# @end

# @step long
long_message = ("ATTACK AT DAWN. " * 63)[:1000].encode()
sender = Sender(1)
nonce1, sealed = sender.seal(long_message)
print("key bytes      :", len(key))
print("message bytes  :", len(long_message))
print("ciphertext+tag :", len(sealed))  # @note The ciphertext is as long as the message, plus a 16-byte tag.
print("opened intact  :", str(gcm.decrypt(nonce1, sealed, None) == long_message).lower())
# @end

# @step tamper
forged = bytearray(sealed)
forged[0] ^= 1  # @note Flip one bit. With a bare one-time pad this would quietly change the message.
try:
    gcm.decrypt(nonce1, bytes(forged), None)
except InvalidTag:  # @note The tag no longer matches, so nothing is returned.
    print("tampered       : rejected")
# @end

# @step nonce
nonce2 = sender.nonce()
print("nonce 1        :", nonce1.hex())
print("nonce 2        :", nonce2.hex())  # @note Never twice under one key: the counter moves on every message.
# @end

# @step reuse
# The mistake. Two messages sealed under the same key and the same nonce, like a pad used twice.
m1, m2 = b"ATTACK THE NORTH BRIDGE AT DAWN", b"HOLD THE RIVER ROAD UNTIL NOON!"
bad, fresh = sender.nonce(), sender.nonce()
c1, c2 = gcm.encrypt(bad, m1, None), gcm.encrypt(bad, m2, None)
x = bytes(a ^ b for a, b in zip(c1, c2))[: len(m1)]  # @note Same key and nonce, same keystream: it cancels, as the pad did.
print("same nonce, c1 xor c2 = m1 xor m2 :", str(x == bytes(a ^ b for a, b in zip(m1, m2))).lower())
print("attacker knows m1, reads m2       :", bytes(a ^ b for a, b in zip(x, m1)).decode())
c3 = gcm.encrypt(fresh, m2, None)  # @note A fresh nonce gives a fresh keystream.
y = bytes(a ^ b for a, b in zip(c1, c3))[: len(m1)]
print("fresh nonce, attacker reads m2    :", str(bytes(a ^ b for a, b in zip(y, m1)) == m2).lower())
# @end
