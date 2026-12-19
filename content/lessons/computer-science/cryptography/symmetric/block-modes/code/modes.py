# ECB, CBC and CTR written by hand on top of ONE AES block call.  pip install cryptography
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

KEY = bytes(range(0x00, 0x10))
IV = bytes(range(0x10, 0x20))
NONCE = bytes(range(0x20, 0x2C))
TEXT = b"PAY 100 TO ALICEPAY 100 TO ALICEPAY 900 TO MALLO"  # 48 bytes: three blocks

# @step block
def block(b):
    # ECB with a single block is just "AES on 16 bytes". The library does the rounds, we do the mode.
    enc = Cipher(algorithms.AES(KEY), modes.ECB()).encryptor()  # @note Never use this mode for more than one block. We only borrow it as the raw cipher.
    return enc.update(b) + enc.finalize()
# @end

def xor(a, b):
    return bytes(x ^ y for x, y in zip(a, b))  # @note zip stops at the shorter input, which is what the last partial CTR block needs.

def chunks(data):
    return [data[i:i + 16] for i in range(0, len(data), 16)]

# @step ecb
def ecb(data):
    return b"".join(block(b) for b in chunks(data))  # @note Every block is encrypted alone, so equal plaintext blocks give equal ciphertext blocks.
# @end

# @step cbc
def cbc(data, iv):
    out, prev = b"", iv
    for b in chunks(data):
        prev = block(xor(b, prev))  # @note Mix in the previous ciphertext block first. This chaining hides repeats.
        out += prev
    return out  # @note Whole blocks only. Real data needs padding (PKCS#7), and CBC alone does not detect tampering.
# @end

# @step ctr
def ctr(data, nonce):
    out = b""
    for i, b in enumerate(chunks(data)):
        counter = nonce + (i + 1).to_bytes(4, "big")  # @note 12-byte nonce plus a 32-bit counter. The counter starts at 1.
        out += xor(b, block(counter))  # @note We encrypt the counter, not the data, and XOR the result in. No padding, any length.
    return out
# @end

# @step main
print("ecb", ecb(TEXT).hex())  # @note The first two 16-byte groups are identical, because the first two plaintext blocks are.
print("cbc", cbc(TEXT, IV).hex())
print("ctr", ctr(TEXT, NONCE).hex())
# @end
