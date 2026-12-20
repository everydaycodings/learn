# An append-only log kept as a Merkle tree: inclusion proofs, consistency proofs, and what the checks refuse. Standard library only.
# The tree and both checks follow RFC 9162 section 2.1 (the same tree as RFC 6962). Hashes are written as hex text.
import hashlib

TEXTS = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet", "kilo"]  # a.txt to k.txt

# @step tree
def sha(*parts: bytes) -> str:
    return hashlib.sha256(b"".join(parts)).hexdigest()

def leaf_hash(data: bytes) -> str:
    return sha(b"\x00", data)  # @note The 00 tag marks a file.

def node_hash(left: str, right: str) -> str:
    return sha(b"\x01", bytes.fromhex(left), bytes.fromhex(right))  # @note The 01 tag marks a pair.

def split(n: int) -> int:
    k = 1
    while k * 2 < n:
        k *= 2
    return k  # @note The largest power of two below n.

def root(hs: list) -> str:
    if len(hs) == 1:
        return hs[0]
    k = split(len(hs))
    return node_hash(root(hs[:k]), root(hs[k:]))
# @end

# @step inclusion
def inclusion_path(m: int, hs: list) -> list:
    if len(hs) == 1:
        return []
    k = split(len(hs))
    if m < k:
        return inclusion_path(m, hs[:k]) + [root(hs[k:])]  # @note Only hashes travel. Which side each one is on is worked out from the index and the size.
    return inclusion_path(m - k, hs[k:]) + [root(hs[:k])]

def verify_inclusion(index: int, size: int, leaf: str, path: list, trusted: str) -> bool:
    if not 0 <= index < size:
        return False  # @note A position outside the log is refused before any hashing.
    fn, sn, r = index, size - 1, leaf  # @note fn follows the leaf's position, sn follows the last leaf's. They show the side at each level.
    for p in path:
        if sn == 0:
            return False  # @note The proof has more hashes than the tree is tall.
        if fn & 1 or fn == sn:
            r = node_hash(p, r)  # @note The sibling is on the left. (When fn equals sn, the sibling is a hash of a smaller left part.)
            while not fn & 1 and fn != 0:
                fn >>= 1  # @note Skip the levels where this branch had no sibling at all.
                sn >>= 1
        else:
            r = node_hash(r, p)
        fn >>= 1
        sn >>= 1
    return sn == 0 and r == trusted  # @note The proof must use up exactly the right number of hashes, and reach the trusted root.
# @end

# @step consistency
def consistency_proof(m: int, hs: list, known: bool = True) -> list:
    if m == len(hs):
        return [] if known else [root(hs)]
    k = split(len(hs))
    if m <= k:
        return consistency_proof(m, hs[:k], known) + [root(hs[k:])]  # @note The old tree is either the left part of the new one, or its left part plus something inside the right part.
    return consistency_proof(m - k, hs[k:], False) + [root(hs[:k])]

def verify_consistency(first: int, second: int, first_root: str, second_root: str, proof: list) -> bool:
    if not (0 < first < second) or not proof:
        return False
    path = [first_root] + proof if first & (first - 1) == 0 else proof  # @note When the old size is a power of two, the old root is itself one of the nodes.
    fn, sn = first - 1, second - 1
    while fn & 1:
        fn >>= 1
        sn >>= 1
    fr = sr = path[0]  # @note Rebuild BOTH roots from the same hashes: the old one and the new one.
    for c in path[1:]:
        if sn == 0:
            return False
        if fn & 1 or fn == sn:
            fr, sr = node_hash(c, fr), node_hash(c, sr)
            while not fn & 1 and fn != 0:
                fn >>= 1
                sn >>= 1
        else:
            sr = node_hash(sr, c)
        fn >>= 1
        sn >>= 1
    return fr == first_root and sr == second_root and sn == 0  # @note Both rebuilt roots must match the heads we hold, and the proof must be used up.
# @end

leaves = [leaf_hash(t.encode()) for t in TEXTS]
head5 = root(leaves[:5])  # @note A head is what we saved when the log had that many entries.
head8 = root(leaves[:8])
head11 = root(leaves)
word = lambda ok: "accepted" if ok else "refused"
print("head at 5 entries  :", head5)
print("head at 8 entries  :", head8)
print("head at 11 entries :", head11)
p2 = inclusion_path(2, leaves)
p10 = inclusion_path(10, leaves)
print(f"c.txt in 11 : proof length {len(p2)}, {word(verify_inclusion(2, 11, leaves[2], p2, head11))}")
print(f"k.txt in 11 : proof length {len(p10)}, {word(verify_inclusion(10, 11, leaves[10], p10, head11))}")
c58 = consistency_proof(5, leaves[:8])
c811 = consistency_proof(8, leaves)
print(f"5 -> 8      : proof length {len(c58)}, {word(verify_consistency(5, 8, head5, head8, c58))}")
print(f"8 -> 11     : proof length {len(c811)}, {word(verify_consistency(8, 11, head8, head11, c811))}")

# @step attacks
print("attacks")
forged = leaf_hash(b"charlie!")
print("  edited file charlie!         :", word(verify_inclusion(2, 11, forged, p2, head11)))
print("  real file at index 3         :", word(verify_inclusion(3, 11, leaves[2], p2, head11)))
print("  index 11 in a log of 11      :", word(verify_inclusion(11, 11, leaves[10], p10, head11)))
print("  one hash cut from the proof  :", word(verify_inclusion(2, 11, leaves[2], p2[1:], head11)))
print("  one hash added to the proof  :", word(verify_inclusion(2, 11, leaves[2], p2 + [leaves[0]], head11)))
inner = bytes.fromhex(root(leaves[0:2])) + bytes.fromhex(root(leaves[2:4]))  # @note 64 bytes: the two children of the node above leaves 0 to 3.
print("  two child hashes as a file   :", word(verify_inclusion(0, 11, leaf_hash(inner), [root(leaves[4:8]), root(leaves[8:])], head11)))
evil = leaves[:2] + [leaf_hash(b"evil")] + leaves[3:]
print("  evil.txt with its own root   :", word(verify_inclusion(2, 11, evil[2], inclusion_path(2, evil), head11)))  # @note We check against OUR saved head. The root that arrives with the proof is never used.
rewritten = [leaf_hash(b"alpha!")] + leaves[1:]
print("  history rewritten (a.txt)    :", word(verify_consistency(8, 11, head8, root(rewritten), consistency_proof(8, rewritten))))
print("  [a,b,c] and [a,b,c,c]        :", "same root" if root(leaves[:3]) == root(leaves[:3] + [leaves[2]]) else "different roots")
# @end
