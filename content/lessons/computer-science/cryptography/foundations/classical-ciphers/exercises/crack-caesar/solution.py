# The shift that was used to lock a Caesar message: try all 26 and keep the one that looks most like English.
def crack_caesar(text):
    counts = count_letters(text)
    best, best_score = 0, -1
    for shift in range(26):
        score = score_shift(counts, shift)
        if score > best_score:
            best, best_score = shift, score
    return best
