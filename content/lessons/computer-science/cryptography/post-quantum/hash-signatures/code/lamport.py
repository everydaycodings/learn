# A Lamport one-time signature with SHA-256, from scratch. This key signs 8 bits so it fits on a page; a real one signs all 256.
import hashlib

sha = lambda b: list(hashlib.sha256(bytes(b)).digest())  # @note SHA-256 of a list of bytes, as a list of 32 bytes.
hexs = lambda b: bytes(b).hex()
text = lambda s: list(s.encode())
SEED = text("learn-hash-signatures")  # @note Every secret comes from this seed, so every language prints the same key. Real keys use fresh random bytes.
N = 8  # @note The number of digest bits this key can sign.

# @step keygen
def secret(i, b):
    return sha(SEED + [0, i, b])  # @note The secret for position i and bit value b: a hash of the seed and where it belongs.

sk = [[secret(i, b) for b in (0, 1)] for i in range(N)]  # @note 8 pairs of secrets: 16 in all.
pk = [[sha(s) for s in pair] for pair in sk]  # @note The public key is the hash of every secret. Nobody can run a hash backwards to find a secret.
# @end

def digest_bits(message):
    d = sha(text(message))
    return [(d[i >> 3] >> (7 - (i & 7))) & 1 for i in range(N)]  # @note The first 8 bits of the message's SHA-256, first bit first.

# @step sign
def sign(bits):
    return [sk[i][b] for i, b in enumerate(bits)]  # @note For each bit, reveal the secret that belongs to its value. The other secret of the pair stays hidden.
# @end

# @step verify
def verify(bits, sig):
    if len(bits) != N or len(sig) != N:
        return False  # @note A signature of the wrong length is refused before anything else.
    return all(len(sig[i]) == 32 and sha(sig[i]) == pk[i][b] for i, b in enumerate(bits))  # @note Hash each revealed secret and compare it with the public hash for that bit.
# @end

message = "PAY BOB 5"
bits = digest_bits(message)
sig = sign(bits)
word = lambda ok: "accepted" if ok else "rejected"
print("message    :", message)
print("digest     :", "".join(map(str, bits)))
print("key        : pair 0 hashes", hexs(pk[0][0])[:6], hexs(pk[0][1])[:6])
print(f"signature  : {len(sig)} secrets of 32 bytes = {len(sig) * 32} bytes")
print("verify     :", word(verify(bits, sig)))
print("other text :", word(verify(digest_bits("PAY BOB 6"), sig)), "(PAY BOB 6)")
print("empty sig  :", word(verify(bits, [])))
print("full size  : 256 pairs, signature", 256 * 32, "bytes, public key", 2 * 256 * 32, "bytes")

# @step leak
second = "PAY EVE 500"
bits2 = digest_bits(second)
sig2 = sign(bits2)  # @note A careless signer uses the same key for a second message.
has = [[False, False] for _ in range(N)]
for b in (bits, bits2):
    for i, v in enumerate(b):
        has[i][v] = True  # @note Everything revealed is now known to anyone who saw the signatures.
held = sum(x for pair in has for x in pair)
signable = 1
for a, b in has:
    signable *= 2 if a and b else 1  # @note A position with both secrets known can sign either bit, so it doubles the digests the attacker can sign.
print("second     :", second, "digest", "".join(map(str, bits2)))
print(f"known      : {held} of {2 * N} secrets")
print(f"signable   : {signable} of {2 ** N} digests")

def grind(wish, known):
    c = 1
    while True:  # @note Try "wish #1", "wish #2", ... until a message's digest uses only secrets the attacker holds.
        m = f"{wish} #{c}"
        if all(known[i][v] for i, v in enumerate(digest_bits(m))):
            return m
        c += 1

forged_text = grind("PAY MALLORY 500", has)
secrets = {(i, v): s[i] for b, s in ((bits, sig), (bits2, sig2)) for i, v in enumerate(b)}
forged = [secrets[(i, v)] for i, v in enumerate(digest_bits(forged_text))]  # @note The forged signature is built only from secrets that were already revealed.
print("forged     :", forged_text, word(verify(digest_bits(forged_text), forged)))
one = [[b == 0, b == 1] for b in bits]
print("one signature only :", grind("PAY MALLORY 500", one))
# @end
