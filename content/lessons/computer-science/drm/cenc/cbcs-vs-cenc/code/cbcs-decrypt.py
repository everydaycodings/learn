# Decrypt one 'cbcs' sample: AES-128-CBC on a pattern of blocks, the chain restarting at the constant IV in every subsample.
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

KEY = bytes.fromhex("8a2f2a112c8b2bb32350df1dc6e93ae1")  # the content key, from the license in a real player
IV = bytes.fromhex("6c0e4b9d27a5f1830be2d4c7a951368f")  # the constant IV, 16 bytes, from the tenc box
SUBSAMPLES = [(5, 21), (5, 19)]  # (clear bytes, protected bytes), from senc
PATTERN = (1, 9)  # (crypt_byte_block, skip_byte_block), from tenc
SAMPLE = bytes.fromhex("00000016656c3738cd7dce2cbef657d4bcfbf0051b6c6f776c7900000014416bf64328192a760e60925cde3061a71d313073")


# @step runs
def runs(size, crypt, skip):
    blocks = size // 16  # @note Only whole 16-byte blocks count. A partial block at the end is never encrypted.
    if skip == 0:
        return [(0, blocks * 16)] if blocks else []
    return [(b * 16, min(b + crypt, blocks) * 16) for b in range(0, blocks, crypt + skip)]  # @note Encrypt crypt blocks, step over skip blocks, and repeat. 1 and 9 means block 0, block 10, block 20 and so on.
# @end


# @step check
def check(size, subsamples, pattern, iv):
    if len(iv) != 16:
        return f"IV is {len(iv)} bytes, CBC needs 16"
    if pattern == (0, 0) and subsamples:
        return "pattern 0:0 with subsamples is ambiguous: ffmpeg refuses it and Chromium encrypts every block"  # @note Implementations disagree about 0:0 for video, so a reader that refuses it never guesses wrong.
    total = sum(c + p for c, p in subsamples)
    if total != size:
        return f"subsamples cover {total} bytes, sample is {size} bytes"
    return ""
# @end


# @step decrypt
def decrypt(sample, subsamples, pattern, iv, never_restart=False):
    problem = check(len(sample), subsamples, pattern, iv)
    if problem:
        raise ValueError(problem)
    out, o, prev = bytearray(sample), 0, iv
    for clear, protected in subsamples:
        o += clear  # @note The clear bytes are skipped: copied as they are.
        spans = [(o + a, o + b) for a, b in runs(protected, *pattern)]
        data = b"".join(sample[a:b] for a, b in spans)  # @note The encrypted blocks of this subsample, side by side. The clear blocks between them are left out of the chain.
        if not never_restart:
            prev = iv  # @note The chain starts again at the IV for every subsample. This is the line the mistake leaves out.
        plain = Cipher(algorithms.AES(KEY), modes.CBC(prev)).decryptor().update(data) if data else b""  # @note One CBC decryption over all the encrypted blocks of the subsample: each block is chained to the one before it.
        u = 0
        for a, b in spans:
            out[a:b] = plain[u:u + b - a]
            u += b - a
        if data:
            prev = data[-16:]  # @note The last ciphertext block is what the next link would be chained to, if the chain went on.
        o += protected
    return bytes(out)
# @end


# @step show
def refused(*args):
    try:
        decrypt(*args)
        return "accepted"
    except ValueError as e:
        return f"refused: {e}"


clear = decrypt(SAMPLE, SUBSAMPLES, PATTERN, IV)
print("constant IV", IV.hex())
o = 0
for k, (c, p) in enumerate(SUBSAMPLES):
    a, b = runs(p, *PATTERN)[0]
    print(f"subsample {k}: encrypted {o + c + a}-{o + c + b}, clear after it {o + c + b}-{o + c + p}")
    o += c + p
print("nal 0:", clear[5:26].decode())
print("nal 1:", clear[31:50].decode())
print(f'readable without the key: "{SAMPLE[21:26].decode()}" and "{SAMPLE[47:50].decode()}"')
print("chain not restarted, nal 1:", decrypt(SAMPLE, SUBSAMPLES, PATTERN, IV, True)[31:50].hex())
print("8-byte IV:", refused(SAMPLE, SUBSAMPLES, PATTERN, IV[:8]))
print("pattern 0:0 for video:", refused(SAMPLE, SUBSAMPLES, (0, 0), IV))
print("subsamples add up to 49:", refused(SAMPLE, [(5, 21), (5, 18)], PATTERN, IV))
for size in (21, 15):
    done = sum(b - a for a, b in runs(size, *PATTERN))
    print(f"protected size {size}: {done} bytes decrypted, {size - done} left clear")
# @end
