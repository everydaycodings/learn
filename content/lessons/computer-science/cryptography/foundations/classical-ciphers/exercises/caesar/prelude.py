def shift_letter(ch, k):
    return chr(65 + (ord(ch) - 65 + k) % 26)
