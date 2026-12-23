# Read an HLS playlist: attribute lists with quoted commas, relative links, a master playlist and a media playlist, and bad input.
# Run with: python3 hls-parse.py
MASTER = "#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-INDEPENDENT-SEGMENTS\n#EXT-X-SESSION-KEY:METHOD=SAMPLE-AES,URI=\"skd://7c745cac571cf7d74128e25c83c9a84e\",KEYFORMAT=\"com.apple.streamingkeydelivery\",KEYFORMATVERSIONS=\"1\"\n#EXT-X-STREAM-INF:BANDWIDTH=400000,AVERAGE-BANDWIDTH=330000,RESOLUTION=426x240,CODECS=\"avc1.42c01e,mp4a.40.2\",FRAME-RATE=24.000\nv240/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=800000,AVERAGE-BANDWIDTH=700000,RESOLUTION=640x360,CODECS=\"avc1.4d401e,mp4a.40.2\",FRAME-RATE=24.000\nv360/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2800000,AVERAGE-BANDWIDTH=2400000,RESOLUTION=1280x720,CODECS=\"avc1.64001f,mp4a.40.2\",FRAME-RATE=24.000\nv720/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=5000000,AVERAGE-BANDWIDTH=4300000,RESOLUTION=1920x1080,CODECS=\"avc1.640028,mp4a.40.2\",FRAME-RATE=24.000\nv1080/index.m3u8\n"
MEDIA = "#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:6\n#EXT-X-MEDIA-SEQUENCE:0\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI=\"skd://7c745cac571cf7d74128e25c83c9a84e\",KEYFORMAT=\"com.apple.streamingkeydelivery\",KEYFORMATVERSIONS=\"1\"\n#EXT-X-MAP:URI=\"init.mp4\"\n#EXTINF:6.000,\nseg_0.m4s\n#EXTINF:6.000,\nseg_1.m4s\n#EXTINF:6.000,\nseg_2.m4s\n#EXTINF:6.000,\nseg_3.m4s\n#EXTINF:6.000,\nseg_4.m4s\n#EXTINF:6.000,\nseg_5.m4s\n#EXTINF:6.000,\nseg_6.m4s\n#EXTINF:6.000,\nseg_7.m4s\n#EXT-X-ENDLIST\n"
LIVE = "#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:6\n#EXT-X-MEDIA-SEQUENCE:1200\n#EXT-X-MAP:URI=\"init.mp4\"\n#EXTINF:6.000,\nseg_1200.m4s\n#EXTINF:6.000,\nseg_1201.m4s\n#EXTINF:6.000,\nseg_1202.m4s\n"


MASTER_URL = "https://cdn.example.com/lighthouse/hls/master.m3u8"
MEDIA_URL = "https://cdn.example.com/lighthouse/hls/v720/index.m3u8"


# @step attrs
def attr(lst, name):
    i = 0
    while i < len(lst):
        eq = lst.find("=", i)
        if eq < 0:
            break
        quoted = lst[eq + 1:eq + 2] == '"'
        start = eq + (2 if quoted else 1)
        end = lst.find('"' if quoted else ",", start)  # @note A quoted value runs to its closing quote, so a comma inside it, as in CODECS="avc1.42c01e,mp4a.40.2", does not end it.
        if end < 0:
            end = len(lst)
        if lst[i:eq] == name:
            return lst[start:end]
        i = end + (2 if quoted else 1)
    return ""
# @end


# @step resolve
def scheme_end(s):
    if not s or not (s[0].isascii() and s[0].isalpha()):
        return -1
    for i in range(1, len(s)):
        if s[i] == ":":
            return i
        if not (s[i].isascii() and s[i].isalnum()) and s[i] not in "+.-":
            return -1
    return -1


def resolve(base, ref):
    if scheme_end(ref) >= 0:
        return ref  # @note A link that starts with a scheme such as https: or skd: is already complete.
    b = scheme_end(base)
    if b < 0 or base[b:b + 3] != "://":
        return ref
    host_end = b + 3
    while host_end < len(base) and base[host_end] not in "/?#":
        host_end += 1
    if ref.startswith("//"):
        return base[:b + 1] + ref
    path_end = host_end
    while path_end < len(base) and base[path_end] not in "?#":
        path_end += 1
    path = base[host_end:path_end] or "/"
    cut = 0
    while cut < len(ref) and ref[cut] not in "?#":
        cut += 1
    merged = ref[:cut] if ref.startswith("/") else path[:path.rfind("/") + 1] + ref[:cut]  # @note A link without a leading slash starts from the folder of the playlist that holds it.
    out = []
    segs = merged.split("/")
    for i, s in enumerate(segs):
        last = i == len(segs) - 1
        if s == ".":
            if last:
                out.append("")
        elif s == "..":  # @note Two dots mean go up one folder, but never above the root.
            if len(out) > 1:
                out.pop()
            if last:
                out.append("")
        else:
            out.append(s)
    return base[:host_end] + "/".join(out) + ref[cut:]
# @end


# @step master
def playlist_lines(text):
    allv = [l.strip() for l in text.split("\n")]
    if allv[0] != "#EXTM3U":
        raise ValueError("not a playlist: the first line is not #EXTM3U")  # @note Every playlist must start with #EXTM3U. An empty file or a web page fails here.
    return [l for l in allv[1:] if l != ""]


def parse_master(text, base):
    variants, session_key, pending = [], "", None
    for l in playlist_lines(text):
        if l.startswith("#EXT-X-STREAM-INF:"):
            pending = l[18:]
        elif l.startswith("#EXT-X-SESSION-KEY:"):
            session_key = l[19:]
        elif not l.startswith("#") and pending is not None:  # @note The line after a STREAM-INF tag is the address of that rendition's own playlist.
            bandwidth = attr(pending, "BANDWIDTH")
            if bandwidth == "":
                raise ValueError("EXT-X-STREAM-INF without BANDWIDTH")
            variants.append((int(bandwidth), attr(pending, "RESOLUTION"), attr(pending, "CODECS"), resolve(base, l)))
            pending = None
    return variants, session_key
# @end


# @step media
def parse_media(text, base):
    target, sequence, ended, init, duration, segments = 0, 0, False, "", -1.0, []
    for l in playlist_lines(text):
        if l.startswith("#EXT-X-TARGETDURATION:"):
            target = int(l[22:])
        elif l.startswith("#EXT-X-MEDIA-SEQUENCE:"):
            sequence = int(l[22:])
        elif l.startswith("#EXT-X-MAP:"):
            init = resolve(base, attr(l[11:], "URI"))  # @note For fragmented MP4 the map line names the init segment (ftyp and moov) that comes before every media segment.
        elif l.startswith("#EXTINF:"):
            duration = float(l[8:].split(",")[0])
        elif l == "#EXT-X-ENDLIST":
            ended = True  # @note No end tag means the stream is live: more segments will appear and the player must reload the playlist.
        elif not l.startswith("#") and duration >= 0:
            segments.append((sequence + len(segments), duration, resolve(base, l)))  # @note A segment's number is the playlist's media sequence plus its place in the list.
            duration = -1.0
    if target == 0:
        raise ValueError("media playlist without EXT-X-TARGETDURATION")
    return target, sequence, ended, init, segments
# @end


variants, key = parse_master(MASTER, MASTER_URL)
print(f"variants {len(variants)}")
for bw, res, codecs, uri in variants:
    print(f"  {bw} {res} {codecs} {uri}")
print(f"session key: {attr(key, 'METHOD')} {attr(key, 'URI')} {attr(key, 'KEYFORMAT') or 'identity'}")
target, sequence, ended, init, segs = parse_media(MEDIA, MEDIA_URL)
total = sum(s[1] for s in segs)
print(f"media: target {target} sequence {sequence} {'vod' if ended else 'live'} segments {len(segs)} total {total:.3f}s")
print(f"init {init}")
for n, d, uri in (segs[0], segs[-1]):
    print(f"seg {n} {d:.3f} {uri}")
_, lseq, lend, _, lsegs = parse_media(LIVE, MEDIA_URL)
print(f"live: sequence {lseq} to {lsegs[-1][0]} {'vod' if lend else 'live'}")
for name, text in [("empty", ""), ("no tag", "#EXT-X-VERSION:7\nseg.m4s\n"), ("no bandwidth", '#EXTM3U\n#EXT-X-STREAM-INF:CODECS="avc1.42c01e,mp4a.40.2"\nv.m3u8\n')]:
    try:
        parse_master(text, MASTER_URL)
        print(f"{name}: ok")
    except ValueError as e:
        print(f"{name}: error {e}")
