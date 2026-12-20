# Write the letters A to Z of text in rows of n, then return the n columns, each as a string.
def columns(text, n):
    cols = [""] * n
    i = 0
    for ch in text:
        if "A" <= ch <= "Z":
            cols[i % n] += ch
            i += 1
    return cols
