# Base64 from scratch (RFC 4648). No library: only lists of numbers and a 64-character alphabet.
# @step alphabet
ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"  # @note Number 0 is A, 25 is Z, 26 is a, 51 is z, 52 is 0, 61 is 9, 62 is + and 63 is /. Six bits can hold 0 to 63, so this is one character per six bits.
# @end


def encode(data):
    out = ""
    for i in range(0, len(data), 3):  # @note Three bytes at a time: 24 bits, which is exactly four groups of six.
        group = data[i:i + 3]
        # @step join
        padded = group + [0] * (3 - len(group))  # @note The last group may hold fewer than three bytes. Missing bytes count as zero for now.
        n = (padded[0] << 16) | (padded[1] << 8) | padded[2]  # @note Shift each byte to its place and combine: one 24-bit number.
        # @end
        # @step split
        sextets = [(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63]  # @note Cut the 24 bits into four numbers from 0 to 63. & 63 keeps the lowest six bits.
        # @end
        # @step lookup
        chars = "".join(ALPHABET[s] for s in sextets)  # @note Each number picks one character of the alphabet.
        # @end
        # @step pad
        kept = len(group) + 1  # @note 1 byte holds 8 bits, which fill 2 characters. 2 bytes fill 3 characters. 3 bytes fill 4.
        out += chars[:kept] + "=" * (4 - kept)  # @note The characters that only held filler zeros are replaced by =, so the length is always a multiple of 4.
        # @end
    return out


# @step decode
def decode(text):
    """The bytes, or None when the text is not exactly what encode() could have written."""
    if len(text) % 4 != 0:  # @note Encoder output is always a multiple of 4 characters.
        return None
    pads = 2 if text.endswith("==") else 1 if text.endswith("=") else 0  # @note Only the last one or two characters may be =.
    body = text[:len(text) - pads]
    out = []
    for i in range(0, len(body), 4):
        group = [ALPHABET.find(c) for c in body[i:i + 4]]
        if -1 in group:  # @note A character outside the alphabet, or an = in the middle. Refuse, do not guess.
            return None
        n = 0
        for k, v in enumerate(group):
            n |= v << (18 - 6 * k)  # @note Put the six-bit numbers side by side again.
        count = len(group) * 6 // 8  # @note 4 characters give 3 bytes, 3 give 2, 2 give 1.
        if n & ((1 << (24 - 8 * count)) - 1):  # @note The bits beyond the last whole byte must be zero. Otherwise two different texts would decode to the same bytes.
            return None
        out += [(n >> 16) & 255, (n >> 8) & 255, n & 255][:count]
    return out
# @end


# @step check
for word in ["Hi Bob", "Hi B", "Hi"]:
    print(f"{word} -> {encode(list(word.encode()))}")
rfc = {"": "", "f": "Zg==", "fo": "Zm8=", "foo": "Zm9v", "foob": "Zm9vYg==", "fooba": "Zm9vYmE=", "foobar": "Zm9vYmFy"}  # @note The test vectors from RFC 4648 section 10.
ok = all(encode(list(k.encode())) == v and decode(v) == list(k.encode()) for k, v in rfc.items())
print("rfc 4648 section 10 :", "ok" if ok else "FAILED")
print("decode SGkgQm9i :", bytes(decode("SGkgQm9i")).decode())
for bad in ["SGk", "SG!g", "SGk=SGk=", "Zh=="]:
    print(f"refused {bad} :", "yes" if decode(bad) is None else "NO")
# @end
