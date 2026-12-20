# English letter frequencies, A to Z, in parts per thousand (Lewand, Cryptological Mathematics).
ENGLISH = [82, 15, 28, 43, 127, 22, 20, 61, 70, 2, 8, 40, 24, 67, 75, 19, 2, 60, 63, 91, 28, 10, 24, 2, 20, 1]

def count_letters(text):
    counts = [0] * 26
    for ch in text:
        if "A" <= ch <= "Z":
            counts[ord(ch) - 65] += 1
    return counts

def score_shift(counts, shift):
    total = 0
    for i in range(26):
        total += counts[(i + shift) % 26] * ENGLISH[i]
    return total
