# A Merkle tree over eight small files: leaf hashes, pair hashes, the root, a proof for one file, and the check. Standard library only.
# Tree shape and tag bytes follow RFC 9162 section 2.1 (the same as RFC 6962). Hashes are written as hex text.
import hashlib

FILES = [("a.txt", "alpha"), ("b.txt", "bravo"), ("c.txt", "charlie"), ("d.txt", "delta"), ("e.txt", "echo"), ("f.txt", "foxtrot"), ("g.txt", "golf"), ("h.txt", "hotel")]

# @step leaf
def leaf_hash(data: bytes) -> str:
    return hashlib.sha256(b"\x00" + data).hexdigest()  # @note The 00 tag goes in front, so a hashed file can never be mistaken for a hashed pair.
# @end

# @step node
def node_hash(left: str, right: str) -> str:
    return hashlib.sha256(b"\x01" + bytes.fromhex(left) + bytes.fromhex(right)).hexdigest()  # @note The 01 tag, then the two 32-byte hashes. Order matters: left first.
# @end

# @step root
def root(hashes: list) -> str:
    if len(hashes) == 1:
        return hashes[0]  # @note One hash left: that is the root of a tree with one leaf.
    k = 1
    while k * 2 < len(hashes):
        k *= 2  # @note k is the largest power of two below the count. 8 leaves split 4 and 4, and 5 leaves split 4 and 1.
    return node_hash(root(hashes[:k]), root(hashes[k:]))  # @note Each side becomes one hash, and the two are paired.
# @end

# @step proof
def proof(index: int, hashes: list) -> list:
    if len(hashes) == 1:
        return []  # @note A single leaf needs no help: it is the root.
    k = 1
    while k * 2 < len(hashes):
        k *= 2
    if index < k:
        return proof(index, hashes[:k]) + [("right", root(hashes[k:]))]  # @note The leaf is in the left half, so the whole right half is folded into one hash and handed over.
    return proof(index - k, hashes[k:]) + [("left", root(hashes[:k]))]  # @note The leaf is in the right half, so the left half is handed over, and it sits on the left.
# @end

# @step verify
def verify(data: bytes, steps: list, expected: str) -> bool:
    h = leaf_hash(data)  # @note Start from the file itself, never from a hash the sender supplies.
    for side, sibling in steps:
        h = node_hash(sibling, h) if side == "left" else node_hash(h, sibling)  # @note Climb one level per step. The side says whether the sibling goes on the left or the right.
    return h == expected  # @note The root must come from a place you trust, not from the sender of the proof.
# @end

hashes = [leaf_hash(text.encode()) for _, text in FILES]
top = root(hashes)
accepted = lambda b: "accepted" if b else "rejected"
print("leaf c.txt       :", hashes[2])
print("pair a.txt+b.txt :", node_hash(hashes[0], hashes[1]))
print("root of 8 files  :", top)
steps = proof(2, hashes)
print(f"proof for c.txt, index 2: {len(steps)} hashes, {len(steps) * 32} bytes")
for side, sibling in steps:
    print(f"  {side:<5} {sibling}")
print("verify charlie   :", accepted(verify(b"charlie", steps, top)))
print("verify charlie!  :", accepted(verify(b"charlie!", steps, top)))
print("verify, sides swapped :", accepted(verify(b"charlie", [("right" if s == "left" else "left", h) for s, h in steps], top)))
print("root of 5 files  :", root(hashes[:5]))
