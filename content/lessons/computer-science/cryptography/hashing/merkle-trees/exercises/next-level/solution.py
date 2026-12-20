# Take a list of hashes and return the list one level up.
# Neighbours are paired, and a hash with no partner goes up unchanged. node_hash is given above.
def next_level(hashes):
    up = []
    for i in range(0, len(hashes), 2):
        up.append(node_hash(hashes[i], hashes[i + 1]) if i + 1 < len(hashes) else hashes[i])
    return up
