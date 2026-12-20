# Move one capital letter k places along the alphabet, wrapping from Z round to A. k can be negative.
def shift_letter(ch, k):
    n = ord(ch) - 65  # A is 0, Z is 25
    return chr(65 + (n + k) % 26)
