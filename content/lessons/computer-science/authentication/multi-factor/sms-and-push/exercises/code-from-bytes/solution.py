# Make a six-digit code from random bytes. Four bytes make a number; a number at or above 4,294,000,000 is thrown away and the next four bytes are tried.
# Return None when no block is good.
def code_from_bytes(data):
    for i in range(0, len(data) - 3, 4):
        v = int.from_bytes(bytes(data[i:i + 4]), "big")
        if v < 4294000000:
            return str(v % 1000000).zfill(6)
    return None
