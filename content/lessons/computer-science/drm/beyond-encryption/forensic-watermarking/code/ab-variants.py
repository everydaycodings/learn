# A toy A/B forensic watermark: a 24-bit session ID plus a CRC-8 check, spelled out one bit per segment as variant A (0) or B (1),
# read back from a damaged leak by majority vote, and compared with every known session. A toy of our own, not a real system.
SEGMENTS = 160  # a made-up live event: 160 segments of 6 seconds
ALICE, BOB, CAROL = 7381920, 12906054, 2218377


# @step crc
def crc8(data):
    c = 0
    for b in data:
        c ^= b  # @note Bring the next byte into the running value.
        for _ in range(8):
            c = ((c << 1) ^ 0x07) & 0xFF if c & 0x80 else (c << 1) & 0xFF  # @note Eight times: shift left, and when a 1 falls off the top, XOR in the polynomial 0x07 (7 in hex).
    return c
# @end


# @step frame
def bits_of(v, n):
    return [(v >> (n - 1 - i)) & 1 for i in range(n)]


def id_bytes(i):
    return [(i >> 16) & 255, (i >> 8) & 255, i & 255]


def frame(i):
    return bits_of(i, 24) + bits_of(crc8(id_bytes(i)), 8)  # @note 24 bits of ID, then 8 bits of check: 32 bits, most significant first.
# @end


# @step schedule
def schedule(i):
    f = frame(i)
    return "".join("B" if f[s % 32] else "A" for s in range(SEGMENTS))  # @note Segment s carries frame bit s mod 32, so the 32 bits repeat five times along 160 segments.
# @end


# @step damage
def damage(copy, cut):
    out = ""
    for s, c in enumerate(copy):
        if s < cut or s % 11 == 5:
            c = "?"  # @note "?" is a segment that is missing or cannot be read: the first ones were cut off, and every 11th is unreadable.
        elif s % 29 == 3:
            c = "B" if c == "A" else "A"  # @note Every 29th is read the wrong way round.
        out += c
    return out
# @end


# @step read
def vote(readings):
    a, b = readings.count("A"), readings.count("B")
    return -1 if a == b else (1 if b > a else 0)  # @note Majority of the readable repeats. No readings, or a tie, gives -1: unknown.


def extract(leak):
    bits = [vote(list(leak[p::32])) for p in range(32)]  # @note The readings of frame bit p are the segments p, p + 32, p + 64 and so on.
    readable = sum(1 for c in leak if c != "?")
    unknown = sum(1 for b in bits if b < 0)
    if unknown:
        return unknown, None, readable  # @note One unknown bit and there is no ID. The code does not guess.
    num = lambda a: int("".join(map(str, a)), 2)
    i = num(bits[:24])
    return unknown, (i if num(bits[24:]) == crc8(id_bytes(i)) else None), readable  # @note The check must match the ID. If not, some bits are wrong and nothing is accused.
# @end


# @step compare
def matches(leak, mine):
    return sum(1 for s in range(len(leak)) if leak[s] != "?" and leak[s] == mine[s])  # @note Count the readable segments where the leak and this session's schedule agree.


def nearest(leak):
    ids = [ALICE, BOB, CAROL]
    i = 1
    while len(ids) < 2000:  # @note 2000 made-up sessions, alice, bob and carol among them.
        ids.append((i * 2654435761 + 40503) % 16777216)
        i += 1
    ranked = sorted(((matches(leak, schedule(x)), x) for x in ids), key=lambda t: (-t[0], t[1]))
    return " ".join(f"{x}:{a}" for a, x in ranked[:3])  # @note The three sessions that agree with the leak most.
# @end


def mix(a, b, alternate):
    return "".join((a[s] if (s % 2 == 0 if alternate else s < len(a) // 2) else b[s]) for s in range(len(a)))


def report(label, leak):
    unknown, i, readable = extract(leak)
    print(f"{label}: readable {readable} unknown {unknown} id {'none' if i is None else i}")


alice, bob = schedule(ALICE), schedule(BOB)
print(f"alice frame {''.join(map(str, frame(ALICE)))} crc {crc8(id_bytes(ALICE))}")
print(f"alice copy {alice[:40]}")
report("damaged (cut 30)", damage(alice, 30))
report("heavy (cut 100)", damage(alice, 100))
for name, alt in (("alternate", True), ("halves", False)):
    m = mix(alice, bob, alt)
    report(name + " mix", m)
    print("  nearest " + nearest(m))
    print(f"  alice {matches(m, alice)} bob {matches(m, bob)}")
