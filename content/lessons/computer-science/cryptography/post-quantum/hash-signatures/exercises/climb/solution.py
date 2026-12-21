# leaf and path are hex hashes. path[h] is the sibling at level h, bottom first. index is the leaf's position (0 is the leftmost).
# Return the root the verifier computes. node_hash is given above.
def climb(leaf, path, index):
    cur = leaf
    for h, sib in enumerate(path):
        cur = node_hash(cur, sib) if (index >> h) & 1 == 0 else node_hash(sib, cur)
    return cur
