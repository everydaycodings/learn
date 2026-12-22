# Keep Alice's bits at the positions where her basis and Bob's basis are the same.
def sift(bits, a_bases, b_bases):
    kept = []
    for i in range(len(bits)):
        if a_bases[i] == b_bases[i]:
            kept.append(bits[i])
    return kept
