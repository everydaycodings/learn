# Swap a key ID into the byte order PlayReady uses. The key ID is 32 hex digits (16 bytes). Reverse the first 4 bytes, then the next 2, then the next 2,
# and leave the last 8 bytes as they are. Return 32 hex digits.
def guid_swap(kid):
    b = [kid[i:i + 2] for i in range(0, 32, 2)]  # two hex digits per byte
    return "".join(b[3::-1] + b[5:3:-1] + b[7:5:-1] + b[8:])
