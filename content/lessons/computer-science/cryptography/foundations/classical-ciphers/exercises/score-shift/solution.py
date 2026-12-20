# How well do these ciphertext letter counts fit English if the shift was `shift`? Higher is better.
def score_shift(counts, shift):
    total = 0
    for i in range(26):
        total += counts[(i + shift) % 26] * ENGLISH[i]
    return total
