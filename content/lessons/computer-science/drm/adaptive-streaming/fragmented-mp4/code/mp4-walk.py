# Walk the boxes of a tiny fragmented MP4, read one fragment, and find where each sample lies. Standard library only.
# The file is a toy: the boxes a player reads for three frames of "Lighthouse", written as hex (257 bytes).
HEX = "000000146674797069736f350000000069736f35000000506d6f6f76000000487472616b00000018746b686400000003000000000000000000000001000000286d646961000000206d64686400000000000000000000000000015f900000000055c400000000000c6672656570616421000000686d6f6f66000000106d666864000000000000000400000050747261660000001474666864000200080000000100000bb80000001474666474010000000000000000083d60000000207472756e0000020100000003000000700000000a0000000b0000000c000000296d646174493a6c616d702d6f6666503a6265616d2d6c656674503a6265616d2d7269676874"
CONTAINERS = ["moov", "trak", "mdia", "moof", "traf"]
FILE = bytes.fromhex(HEX)


def u32(d, o):
    return int.from_bytes(d[o:o + 4], "big")


# @step header
def read_box(d, pos, end):
    """Read one box header at pos, inside a parent that ends at end. Returns (type, size, header) or a reason string."""
    if end - pos < 8:
        return "header cut short"  # @note A header is 8 bytes, so fewer left than that cannot hold one.
    size = u32(d, pos)
    header = 8
    if size == 1:  # @note A size of 1 is a flag: the real size is a 64-bit number in the 8 bytes after the type.
        if end - pos < 16:
            return "header cut short"
        size = int.from_bytes(d[pos + 8:pos + 16], "big")
        header = 16
    elif size == 0:
        size = end - pos  # @note A size of 0 means the box runs to the end of its parent.
    if size < header:
        return "size below the header"  # @note A box is at least as big as its own header. Without this check a size of 0 or 4 would make the walk stand still.
    if size > end - pos:
        return "size past the end"  # @note The size comes from the file, so it can lie. Never read past the parent.
    return d[pos + 4:pos + 8].decode("latin-1"), size, header
# @end


# @step walk
def walk(d, start, end, depth, show):
    """Print every box under start..end, indented by depth. Returns (boxes seen, reason it stopped or "")."""
    if depth > 8:
        return 0, "nested too deep"  # @note Real files nest about 6 deep. A cap keeps a hostile file from recursing forever.
    pos = start
    seen = 0
    while pos < end:
        b = read_box(d, pos, end)
        if isinstance(b, str):
            return seen, b
        kind, size, header = b
        seen += 1
        if show:
            print("  " * depth + f"{kind} {size} at {pos}")
        if kind in CONTAINERS:  # @note A container holds only other boxes, so look inside. Any other type, known or not, is skipped by its size.
            n, err = walk(d, pos + header, pos + size, depth + 1, show)
            seen += n
            if err:
                return seen, err
        pos += size  # @note Every box is at least 8 bytes, so pos always moves forward and the loop must end.
    return seen, ""
# @end


# @step timescale
def find(d, kind, start, end):
    """Find the first box of this type, looking inside containers. Returns (start, size, header) or None."""
    pos = start
    while pos < end:
        b = read_box(d, pos, end)
        if isinstance(b, str):
            return None
        k, size, header = b
        if k == kind:
            return pos, size, header
        if k in CONTAINERS:
            hit = find(d, kind, pos + header, pos + size)
            if hit:
                return hit
        pos += size
    return None


def timescale(d):
    """The media header says how many ticks make one second."""
    hit = find(d, "mdhd", 0, len(d))
    if not hit or hit[1] < 32 or d[hit[0] + 8] != 0:
        return 0  # @note Version 1 has 8-byte times and a different layout, so this reader only takes version 0 and 32 bytes.
    return u32(d, hit[0] + 8 + 4 + 8)  # @note After the header: version and flags (4), created (4), modified (4), then the timescale.
# @end


def samples(d, show):
    """Read the fragment and print where each sample lies. Returns the reason it gave up, or "" ."""
    rate = timescale(d)
    moof = find(d, "moof", 0, len(d))
    inside = lambda kind, parent: parent and find(d, kind, parent[0] + 8, parent[0] + parent[1])
    traf = inside("traf", moof)
    mfhd, tfhd, tfdt, trun = inside("mfhd", moof), inside("tfhd", traf), inside("tfdt", traf), inside("trun", traf)
    if not (rate and moof and mfhd and tfhd and tfdt and trun):
        return "a box is missing"
    if mfhd[1] < 16 or tfhd[1] < 16 or tfdt[1] < 20 or trun[1] < 16 or d[tfdt[0] + 8] != 1:
        return "a box is too short"
    tfhd_end = tfhd[0] + tfhd[1]
    trun_end = trun[0] + trun[1]
    # @step fragment
    sequence = u32(d, mfhd[0] + 12)  # @note mfhd: version and flags, then the fragment's sequence number.
    h_flags = u32(d, tfhd[0] + 8) & 0xFFFFFF
    track = u32(d, tfhd[0] + 12)
    p = tfhd[0] + 16
    if h_flags & 0x1:
        p += 8  # @note The tfhd flags say which optional fields are present. Each one that is switched on takes its bytes, in this order.
    if h_flags & 0x2:
        p += 4
    if h_flags & 0x8 and p + 4 > tfhd_end:
        return "a box is too short"
    default_duration = u32(d, p) if h_flags & 0x8 else 0
    start = int.from_bytes(d[tfdt[0] + 12:tfdt[0] + 20], "big")  # @note tfdt version 1: the decode time of the first sample, as a 64-bit number of ticks.
    if show:
        print(f"fragment {sequence}, track {track}, first sample at {start} ticks")
    # @end
    # @step trun
    t_flags = u32(d, trun[0] + 8) & 0xFFFFFF
    count = u32(d, trun[0] + 12)
    q = trun[0] + 16
    if q + 4 * (t_flags & 1) + 4 * ((t_flags >> 2) & 1) > trun_end:
        return "a box is too short"
    data_offset = 0
    if t_flags & 0x1:
        data_offset = u32(d, q) - (1 << 32 if u32(d, q) >= 1 << 31 else 0)  # @note A signed number of bytes, counted from the start of the moof (when the tfhd says default-base-is-moof).
        q += 4
    if t_flags & 0x4:
        q += 4
    entry = 4 * sum(1 for m in (0x100, 0x200, 0x400, 0x800) if t_flags & m)
    if count * entry > trun_end - q:
        return "sample count too large"  # @note Check the count against the bytes that exist before looping on it.
    # @end
    # @step locate
    sizes, durations = [], []
    for _ in range(count):
        duration, size = default_duration, 0
        if t_flags & 0x100:
            duration = u32(d, q)
            q += 4
        if t_flags & 0x200:
            size = u32(d, q)
            q += 4
        if t_flags & 0x400:
            q += 4
        if t_flags & 0x800:
            q += 4
        sizes.append(size)
        durations.append(duration)
    offset = moof[0] + data_offset  # @note The first sample starts data_offset bytes after the start of the moof, and each next one follows the one before.
    if offset < 0 or offset + sum(sizes) > len(d):
        return "data offset outside the file"
    ticks = start
    for i, size in enumerate(sizes):
        if show:
            print(f"sample {i}: {size} bytes at {offset}, starts {ticks * 1000 / rate:.1f} ms: {d[offset:offset + size].decode('latin-1')}")
        offset += size
        ticks += durations[i]
    if show:
        print(f"fragment length: {(ticks - start) * 1000 / rate:.1f} ms")
    return ""
    # @end


first = read_box(FILE, 0, len(FILE))
print(f"first header: {first[0]}, size {first[1]}, header {first[2]} bytes")
print("boxes")
walk(FILE, 0, len(FILE), 0, True)
print(f"timescale: {timescale(FILE)} ticks per second")
samples(FILE, True)


# @step refuse
def set32(d, at, v):
    d[at:at + 4] = v.to_bytes(4, "big")
    return d


# The same readers on damaged copies. Each says why it stopped, and how many boxes it had read by then.
DAMAGED = [
    ("unchanged", lambda d: d),
    ("ftyp size set to 4", lambda d: set32(d, 0, 4)),
    ("ftyp size set to 0", lambda d: set32(d, 0, 0)),
    ("moov size set to 16 million", lambda d: set32(d, 20, 16000000)),
    ("file cut after 21 bytes", lambda d: d[:21]),
    ("sample count set to 4 billion", lambda d: set32(d, 196, 0xFFFFFFFF)),
    ("data offset set to 5000", lambda d: set32(d, 200, 5000)),
]
print("damaged copies")
for name, change in DAMAGED:
    d = change(bytearray(FILE))
    seen, why = walk(d, 0, len(d), 0, False)
    fail = why or samples(d, False)
    print(f"  {name:<30}: {fail or 'ok'} (boxes seen: {seen})")
# @end
