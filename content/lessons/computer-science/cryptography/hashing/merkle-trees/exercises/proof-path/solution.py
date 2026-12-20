# Return the proof for the file at this index: a list of [sibling hash, "left" or "right"], starting at the leaf and going up.
# The word says which side the sibling is on. leaf_hash and next_level are given above.
def proof_for(texts, index):
    level = [leaf_hash(t) for t in texts]
    i = index
    steps = []
    while len(level) > 1:
        sibling = i + 1 if i % 2 == 0 else i - 1
        if sibling < len(level):
            steps.append([level[sibling], "left" if sibling < i else "right"])
        i //= 2
        level = next_level(level)
    return steps
