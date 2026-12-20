# Return the root of the tree for these files, as hex.
# leaf_hash, node_hash and next_level are given above.
def merkle_root(texts):
    level = [leaf_hash(t) for t in texts]
    while len(level) > 1:
        level = next_level(level)
    return level[0]
