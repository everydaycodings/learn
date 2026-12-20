# Shift every capital letter by k. Spaces, digits and punctuation stay as they are.
def caesar(text, k):
    out = ""
    for ch in text:
        out += shift_letter(ch, k) if "A" <= ch <= "Z" else ch
    return out
