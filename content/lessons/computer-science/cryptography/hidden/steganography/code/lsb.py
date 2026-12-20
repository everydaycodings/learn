# Hide a message in the lowest bit of a picture's colour values. Only the standard library.
W, H = 48, 32
MESSAGE = b"MEET AT 6"
KEY = 20261220


def lcg(s):
    return (s * 1664525 + 1013904223) & 0xFFFFFFFF  # @note A tiny number generator, 32 bits wide. It makes the same noise and the same order everywhere.


# @step picture
def make_picture():
    px, s = [], 12345
    for y in range(H):
        for x in range(W):
            s = lcg(s)
            n = (s >> 24) & 3  # @note Camera-like noise, 0 to 3, added to red, green and blue alike.
            r, g, b = 70 + 3 * y, 120 + 2 * y, 200 + y  # @note Sky, lighter towards the horizon.
            if (x - 36) ** 2 + (y - 8) ** 2 <= 25:
                r, g, b = 240, 200, 70  # @note The sun: every pixel within 5 steps of (36, 8).
            tri = abs((x * 2) % 16 - 8)
            if y >= 20 + (tri >> 1):
                r, g, b = 50 + 2 * y - 40, 120 + (tri << 2), 60  # @note Zigzag hills along the bottom.
            px += [r + n, g + n, b + n]  # @note Three numbers per pixel, each 0 to 255, row by row.
    return px
# @end


# @step bits
def to_bits(data):
    return [(b >> (7 - i)) & 1 for b in data for i in range(8)]  # @note Each byte becomes eight bits, the top bit first.


def from_bits(bits):
    return bytes(sum(bit << (7 - i) for i, bit in enumerate(bits[k:k + 8])) for k in range(0, len(bits) - 7, 8))  # @note Eight bits back into one byte.


def stream(data):
    return to_bits(bytes([len(data) >> 8, len(data) & 255])) + to_bits(data)  # @note Two length bytes first, so the reader knows where to stop.
# @end


# @step hide
def hide(px, data, order=None):
    bits = stream(data)
    if len(bits) > len(px):
        raise ValueError("message too long for this picture")  # @note One bit per value is all the room there is.
    out = px[:]  # @note Work on a copy, so the cover stays as it was.
    for i, bit in enumerate(bits):
        at = i if order is None else order[i]  # @note Without a key the bits go in from the top. With one, to the places the key picks.
        out[at] = (out[at] & 254) | bit  # @note 254 is 11111110: clear the lowest bit, then put the message bit there.
    return out
# @end


# @step reveal
def reveal(px, order=None):
    low = lambda i: px[i if order is None else order[i]] & 1  # @note Read only the lowest bit of the i-th place.
    n = 0
    for i in range(16):
        n = n * 2 + low(i)  # @note The first 16 bits are the length in bytes.
    if 16 + n * 8 > len(px):
        return b""  # @note A length that cannot fit means this is not our message (wrong key, or a damaged picture).
    return from_bits([low(16 + i) for i in range(n * 8)])
# @end


# @step spread
def keyed_order(n, key):
    order, s = list(range(n)), key & 0xFFFFFFFF
    for i in range(n - 1, 0, -1):  # @note A shuffle of all the places 0 to n-1, steered by the key.
        s = lcg(s)
        j = (s >> 8) % (i + 1)
        order[i], order[j] = order[j], order[i]
    return order
# @end


cover = make_picture()
print(f"picture  : {W} x {H}, {len(cover)} values, room for {(len(cover) - 16) // 8} bytes")
print("first six:", *cover[:6])

stego = hide(cover, MESSAGE)
changed = sum(a != b for a, b in zip(cover, stego))
biggest = max(abs(a - b) for a, b in zip(cover, stego))
print("hidden   :", len(stream(MESSAGE)), "bits,", changed, "values changed, biggest change", biggest)
print("revealed :", reveal(stego).decode())

order = keyed_order(len(cover), KEY)
spread = hide(cover, MESSAGE, order)
print("spread   : first places", *order[:5])
print("spread revealed :", reveal(spread, order).decode())
print("wrong key reads it :", str(reveal(spread, keyed_order(len(cover), KEY + 1)) == MESSAGE).lower())
