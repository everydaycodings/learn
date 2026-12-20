# word is capital letters only. A = 1 up to Z = 26. Return one number per letter.
def encrypt_word(word, n, e):
    return [mod_pow(ord(c) - 64, e, n) for c in word]
