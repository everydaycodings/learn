# Return True if the text, climbed up the proof, reaches this root.
# proof is a list of [sibling hash, "left" or "right"], from the leaf up. leaf_hash and node_hash are given above.
def verify_file(text, proof, root):
    h = leaf_hash(text)
    for sibling, side in proof:
        h = node_hash(sibling, h) if side == "left" else node_hash(h, sibling)
    return h == root
