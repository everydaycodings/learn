# A Merkle tree of Lamport keys: one public key, four signatures. The shape of XMSS and LMS, at lesson size.
# Real systems use a vetted SLH-DSA (FIPS 205) or LMS/XMSS (RFC 8554, RFC 8391, SP 800-208) library, never this.
import hashlib

sha = lambda b: list(hashlib.sha256(bytes(b)).digest())
hexs = lambda b: bytes(b).hex()
text = lambda s: list(s.encode())
SEED = text("learn-hash-signatures")
N = 8  # @note Digest bits per one-time key, as in the Lamport listing.
HEIGHT = 2  # @note The tree has 2 levels above the leaves, so 2 x 2 = 4 one-time keys.

# @step keygen
def secret(leaf, i, b):
    return sha(SEED + [leaf, i, b])  # @note The same derivation as before, with the leaf number added so every leaf has its own secrets.

sk = [[[secret(leaf, i, b) for b in (0, 1)] for i in range(N)] for leaf in range(2 ** HEIGHT)]
pk = [[[sha(s) for s in pair] for pair in key] for key in sk]  # @note One Lamport public key per leaf.
leaf_of = lambda p: sha([0] + [x for pair in p for h in pair for x in h])  # @note A leaf is the hash of a whole one-time public key, with a 0 in front.
pair_of = lambda l, r: sha([1] + l + r)  # @note A parent is the hash of its two children, with a 1 in front, as in the Merkle tree lesson.
levels = [[leaf_of(p) for p in pk]]
while len(levels[-1]) > 1:
    cur = levels[-1]
    levels.append([pair_of(cur[i], cur[i + 1]) for i in range(0, len(cur), 2)])  # @note Hash neighbours in pairs until one hash is left.
root = levels[-1][0]  # @note The root is the whole public key: 32 bytes, however many one-time keys sit under it.
# @end

def digest_bits(message):
    d = sha(text(message))
    return [(d[i >> 3] >> (7 - (i & 7))) & 1 for i in range(N)]

# @step sign
counter = 0  # @note The signer's state: the next unused leaf. It must never go backwards.
def sign(message):
    global counter
    if counter >= 2 ** HEIGHT:
        return None  # @note Every one-time key is used. A stateful scheme stops here.
    index = counter
    counter += 1  # @note Move the counter before the signature leaves the signer.
    return sign_at(index, message)

def sign_at(index, message):
    sig = [sk[index][i][b] for i, b in enumerate(digest_bits(message))]  # @note The one-time signature, as in the Lamport listing.
    path = [levels[h][(index >> h) ^ 1] for h in range(HEIGHT)]  # @note The sibling hash at each level: what the verifier needs to climb to the root.
    return {"index": index, "sig": sig, "pk": pk[index], "path": path}
# @end

# @step verify
def verify(message, s):
    if not isinstance(s["index"], int) or s["index"] < 0 or s["index"] >= 2 ** HEIGHT:
        return False  # @note The index must be one of the real leaves. -1 and 4 are refused.
    if len(s["path"]) != HEIGHT or len(s["sig"]) != N or len(s["pk"]) != N:
        return False  # @note A path or signature of the wrong length is refused.
    bits = digest_bits(message)
    if not all(len(s["sig"][i]) == 32 and sha(s["sig"][i]) == s["pk"][i][b] for i, b in enumerate(bits)):  # @note First the Lamport check against the public key that came with the signature.
        return False
    cur = leaf_of(s["pk"])  # @note Then climb: is that public key one of the leaves under the root?
    for h, sib in enumerate(s["path"]):
        cur = pair_of(cur, sib) if (s["index"] >> h) & 1 == 0 else pair_of(sib, cur)  # @note The index, not the sender, says whether the sibling is on the left or the right.
    return cur == root
# @end

word = lambda ok: "accepted" if ok else "rejected"
print("root       :", hexs(root))
print("signature  :", N * 32 + 2 * N * 32 + HEIGHT * 32, "bytes = 8 secrets + 16 hashes + 2 path hashes, 32 bytes each")
messages = ["PAY BOB 5", "PAY BOB 6", "PAY BOB 7", "PAY BOB 8"]
signed = [sign(m) for m in messages]
for i, s in enumerate(signed):
    print(f"sign {i}     : index {s['index']} {messages[i]} {word(verify(messages[i], s))}")
print("fifth      :", "refused, all 4 keys used" if sign("PAY BOB 9") is None else "signed")
s1 = signed[1]
print("wrong text :", word(verify("PAY BOB 5", s1)))
print("index -1   :", word(verify(messages[1], {**s1, "index": -1})))
print("index 4    :", word(verify(messages[1], {**s1, "index": 4})))
print("index moved:", word(verify(messages[1], {**s1, "index": 0})))
print("empty path :", word(verify(messages[1], {**s1, "path": []})))
print("short path :", word(verify(messages[1], {**s1, "path": s1["path"][1:]})))
flipped = [s1["path"][0][0] ^ 1] + s1["path"][0][1:]
print("bad path   :", word(verify(messages[1], {**s1, "path": [flipped, s1["path"][1]]})))

# @step reuse
counter = 0  # @note A backup of the counter is restored. The signer forgets that leaf 0 was used.
again = sign("PAY EVE 500")  # @note Leaf 0 signs a second, different message.
print("restored   : index", again["index"], "signs a second message,", word(verify("PAY EVE 500", again)))
has = [[False, False] for _ in range(N)]
secrets = {}
for m, s in (("PAY BOB 5", signed[0]), ("PAY EVE 500", again)):
    for i, v in enumerate(digest_bits(m)):
        has[i][v] = True  # @note Anyone who saw both signatures holds these secrets.
        secrets[(i, v)] = s["sig"][i]
c = 1
while True:
    m = f"PAY MALLORY 500 #{c}"  # @note The attacker looks for a message whose digest needs only secrets they hold.
    bits = digest_bits(m)
    if all(has[i][v] for i, v in enumerate(bits)):
        forged = {**again, "sig": [secrets[(i, v)] for i, v in enumerate(bits)]}  # @note Same leaf, same path, same public key. Only the revealed secrets change.
        print("forged     :", m, word(verify(m, forged)), "(never signed by the owner)")
        break
    c += 1
# @end
