# How many times each letter A to Z appears: a list of 26 numbers, A first. Ignore everything else.
def count_letters(text):
    counts = [0] * 26
    for ch in text:
        if "A" <= ch <= "Z":
            counts[ord(ch) - 65] += 1
    return counts
