# Alice and Bob compared `sample` kept bits and found `errors` that differ. Return "keep" if errors per thousand is at most limit, else "abort".
# An empty sample proves nothing, so it also gives "abort".
def decide(errors, sample, limit):
    if sample <= 0:
        return "abort"
    return "keep" if errors * 1000 // sample <= limit else "abort"
