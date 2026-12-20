# Lock (or unlock, when decrypt is true) the capital letters of text with a repeating keyword. Others stay as they are.
def vigenere(text, key, decrypt):
    out = ""
    used = 0  # letters locked so far
    for ch in text:
        if "A" <= ch <= "Z":
            k = ord(key[used % len(key)]) - 65
            out += shift_letter(ch, -k if decrypt else k)
            used += 1
        else:
            out += ch
    return out
