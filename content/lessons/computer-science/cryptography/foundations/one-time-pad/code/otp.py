# The one-time pad: XOR with a key as long as the message, and a pad book that never gives out a byte twice.

# @step xor
def xor(a: bytes, b: bytes) -> bytes:
    if len(a) != len(b):
        raise ValueError("lengths differ")
    return bytes(x ^ y for x, y in zip(a, b))  # @note Each result byte is one message byte XOR one key byte.


def encrypt(message: bytes, pad: bytes) -> bytes:
    if len(pad) < len(message):
        raise ValueError("pad is shorter than the message")  # @note A short key would have to repeat. That breaks the guarantee, so refuse.
    return xor(message, pad[: len(message)])


decrypt = encrypt  # @note XOR with the same bytes undoes itself, so locking and unlocking are one function.
# @end


# @step book
class PadBook:
    def __init__(self, pad: bytes):
        self.pad = bytearray(pad)
        self.used = [False] * len(pad)  # @note One flag per pad byte. A byte is used at most once.

    def take(self, offset: int, n: int) -> bytes:
        if offset < 0 or offset + n > len(self.pad) or any(self.used[offset : offset + n]):
            raise ValueError("those pad bytes are used or missing")  # @note Checked before anything changes, so a refusal burns nothing.
        key = bytes(self.pad[offset : offset + n])
        for i in range(offset, offset + n):
            self.used[i] = True
            self.pad[i] = 0  # @note Wipe the byte. A copy that stays around is a copy someone can steal.
        return key

    def seal(self, message: bytes):
        offset = self.used.index(False)  # @note The first unused byte. The offset travels with the message, in the clear.
        return offset, xor(message, self.take(offset, len(message)))

    def open(self, offset: int, cipher: bytes) -> bytes:
        return xor(cipher, self.take(offset, len(cipher)))  # @note The receiver burns the same bytes on its own copy.
# @end


# The example pad: 24 fixed bytes so every run prints the same numbers. A real pad comes from a physical random source.
PAD = bytes.fromhex("9c2ed157b3680866e33c5f695d9309b341f3f43c657ce59c")
message, other = b"ATTACK", b"DEFEND"

# @step lock
c = encrypt(message, PAD)
print("ciphertext     :", c.hex())
print("decrypted      :", decrypt(c, PAD).decode())
# @end

# @step fake
fake = xor(c, other)  # @note The key that "proves" the ciphertext says DEFEND. Any message of the same length has one.
print("key for DEFEND :", fake.hex())
print("opens as       :", decrypt(c, fake).decode())
# @end

# @step short
try:
    encrypt(message, PAD[:3])
except ValueError:
    print("short pad      : refused")
# @end

# @step send
alice, bob = PadBook(PAD), PadBook(PAD)  # @note Each side holds a copy of the same pad.
for text in (message, other):
    offset, sealed = alice.seal(text)
    print("sent at offset :", offset, "bob read", bob.open(offset, sealed).decode())
print("bytes left     :", alice.used.count(False))
try:
    bob.open(0, c)
except ValueError:
    print("used pad again : refused")  # @note Replaying the first message, or reusing its bytes, is refused by the receiver too.
# @end

# @step reuse
# The mistake the book prevents: two messages locked with the same pad bytes.
c1, c2 = encrypt(message, PAD), encrypt(other, PAD)
x = xor(c1, c2)  # @note The pad cancels. What is left is the first message XOR the second.
print("c1 xor c2 = m1 xor m2 :", str(x == xor(message, other)).lower())
print("read m2 from m1:", xor(x, message).decode())  # @note Anyone who knows or guesses one message reads the other, with no key.
# @end
