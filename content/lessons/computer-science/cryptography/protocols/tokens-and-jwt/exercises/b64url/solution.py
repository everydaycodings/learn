# Encode bytes as base64url, with no "=" at the end. Given to you: ALPHABET, the 64 characters.
# Take the bytes 3 at a time. Three bytes are one 24-bit number, which you read as four 6-bit numbers, each picking a character.
# A last group of 1 byte gives 2 characters, and a last group of 2 bytes gives 3.
def base64url(data):
    out = ""
    for i in range(0, len(data), 3):
        group = data[i:i + 3]
        padded = group + [0] * (3 - len(group))
        n = (padded[0] << 16) | (padded[1] << 8) | padded[2]
        for k in range(len(group) + 1):
            out += ALPHABET[(n >> (18 - 6 * k)) & 63]
    return out
