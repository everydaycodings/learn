# Encrypt with AES-256-GCM first, then hide the sealed bytes in a picture.  pip install cryptography
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

W, H = 48, 32
KEY = bytes(range(32))  # @note A fixed demo key, so the output is the same every run. A real key is random, secret and never in source code.
NONCE = bytes(range(0xA0, 0xAC))  # @note A fixed demo nonce for the same reason. A real one is fresh for every message.


def lcg(s):
    return (s * 1664525 + 1013904223) & 0xFFFFFFFF


def make_picture():  # the same picture as the previous listing
    px, s = [], 12345
    for y in range(H):
        for x in range(W):
            s = lcg(s)
            n = (s >> 24) & 3
            r, g, b = 70 + 3 * y, 120 + 2 * y, 200 + y
            if (x - 36) ** 2 + (y - 8) ** 2 <= 25:
                r, g, b = 240, 200, 70
            tri = abs((x * 2) % 16 - 8)
            if y >= 20 + (tri >> 1):
                r, g, b = 50 + 2 * y - 40, 120 + (tri << 2), 60
            px += [r + n, g + n, b + n]
    return px


def stream(data):
    head = [len(data) >> 8, len(data) & 255]
    return [(byte >> (7 - i)) & 1 for byte in head + list(data) for i in range(8)]


def hide(px, data):
    out = px[:]
    for i, bit in enumerate(stream(data)):
        out[i] = (out[i] & 254) | bit
    return out


def reveal(px):
    n = int("".join(str(v & 1) for v in px[:16]), 2)
    if 16 + n * 8 > len(px):
        return b""
    bits = [v & 1 for v in px[16:16 + n * 8]]
    return bytes(int("".join(map(str, bits[k:k + 8])), 2) for k in range(0, len(bits), 8))


# @step seal
def aad_of(px):
    return bytes([W, H] + [v & 254 for v in px])  # @note Everything about the picture except its lowest bits. Hiding never changes these, so sender and reader get the same bytes.


def seal(px, message):
    return NONCE + AESGCM(KEY).encrypt(NONCE, message, aad_of(px))  # @note Encrypt first. The result is nonce, then ciphertext, then the 16-byte tag. The tag also covers the picture's upper bits.
# @end


# @step open
def open_sealed(px):
    blob = reveal(px)  # @note Find the bytes in the lowest bits, exactly as before.
    if len(blob) < 28:
        return None  # @note Too short to hold a nonce and a tag.
    try:
        return AESGCM(KEY).decrypt(blob[:12], blob[12:], aad_of(px))  # @note The tag is checked before any plaintext comes out.
    except InvalidTag:
        return None  # @note Damaged or changed: say so, and hand back nothing at all.
# @end


cover = make_picture()
blob = seal(cover, b"MEET AT 6")

# @step hide
stego = hide(cover, blob)  # @note The hidden bytes now look like random noise, because that is what ciphertext is.
# @end
used = len(stream(blob))
changed = sum(a != b for a, b in zip(cover, stego))
print(f"sealed   : {len(blob)} bytes, {blob.hex()}")
print(f"hidden   : {used} bits, {changed} values changed")
print("opened   :", open_sealed(stego).decode())


# @step attack
def verdict(px):
    got = open_sealed(px)
    return "rejected" if got is None else "accepted: " + got.decode()


def with_change(px, i, delta):
    return [v ^ delta if k == i else v for k, v in enumerate(px)]


print("one hidden bit flipped         :", verdict(with_change(stego, 40, 1)))  # @note Changes the ciphertext, so the tag fails.
print("one upper bit changed elsewhere:", verdict(with_change(stego, used + 100, 2)))  # @note Not a hidden bit at all, but the tag covers the picture, so it fails too.
print("whole picture brightened by 1  :", verdict([v + 1 for v in stego]))  # @note Every lowest bit flips, so the message is damaged.
print("unused lowest bit flipped      :", verdict(with_change(stego, used + 100, 1)))  # @note Past the end of the message there is nothing to protect, so this is not noticed.
# @end
