# HMAC-DRBG with SHA-256, as in NIST SP 800-90A section 10.1.2. For learning only: never use it as your random source.
import hashlib
import hmac


def mac(key, data):
    return hmac.new(key, data, hashlib.sha256).digest()


class HmacDrbg:
    # @step update
    def update(self, data=b""):
        self.k = mac(self.k, self.v + b"\x00" + data)  # @note Mix the data into the key. With no data, this still replaces the key.
        self.v = mac(self.k, self.v)  # @note The value V is the part that gets turned into output.
        if data:  # @note With data, the standard runs the same two lines again with a 01 byte.
            self.k = mac(self.k, self.v + b"\x01" + data)
            self.v = mac(self.k, self.v)
    # @end

    # @step instantiate
    def __init__(self, entropy, nonce, personal=b""):
        self.k = bytes(32)  # @note The key starts as 32 zero bytes.
        self.v = b"\x01" * 32  # @note V starts as 32 bytes of 01.
        self.update(entropy + nonce + personal)  # @note The secret seed is mixed in. From now on, the state depends on it.
    # @end

    # @step generate
    def generate(self, n):
        out = b""
        while len(out) < n:  # @note Each block of output is one HMAC of the last block.
            self.v = mac(self.k, self.v)
            out += self.v
        self.update()  # @note Replace K and V before returning, so the state that made this output is gone.
        return out[:n]
    # @end

    # @step reseed
    def reseed(self, entropy):
        self.update(entropy)  # @note Fresh entropy goes through the same update, so a state that leaked is repaired.
    # @end


# @step demo
entropy = bytes.fromhex("ca851911349384bffe89de1cbdc46e6831e44d34a4fb935ee285dd14b71a7488")  # @note The first test vector of NIST's HMAC_DRBG file for SHA-256, with no reseed.
nonce = bytes.fromhex("659ba96c601dc69fc902940805ec0ca8")
expected = bytes.fromhex("e528e9abf2dece54d47c7e75e5fe302149f817ea9fb4bee6f4199697d04d5b89d54fbb978a15b5c443c9ec21036d2460b6f73ebad0dc2aba6e624abf07745bc107694bb7547bb0995f70de25d6b29e2d3011bb19d27676c07162c8b5ccde0668961df86803482cb37ed6d5c0bb8d50cf1f50d476aa0458bdaba806f48be9dcb8")
d = HmacDrbg(entropy, nonce)
d.generate(128)  # @note The test lists only the output of the second call.
key_before = d.k
second = d.generate(128)
print("cavp count 0 :", "ok" if second == expected else "WRONG")
print("second output:", second[:8].hex(), "...")
print("key replaced :", "yes" if d.k != key_before else "no")
a = HmacDrbg(entropy, nonce).generate(32)
b = HmacDrbg(entropy, nonce).generate(32)
c = HmacDrbg(bytes([entropy[0] ^ 1]) + entropy[1:], nonce).generate(32)  # @note The same seed with one bit flipped.
print("same seed    :", "same output" if a == b else "different output")
print("one bit off  :", "same output" if a == c else "different output")
# @end
