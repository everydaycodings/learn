# Read a DASH manifest (MPD): a small XML reader, templates and timelines, and the content protection elements.
# Run with: python3 dash-parse.py
MPD = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<MPD xmlns=\"urn:mpeg:dash:schema:mpd:2011\" xmlns:cenc=\"urn:mpeg:cenc:2013\" profiles=\"urn:mpeg:dash:profile:isoff-live:2011\" type=\"static\" mediaPresentationDuration=\"PT48S\" minBufferTime=\"PT4S\">\n  <Period id=\"1\" start=\"PT0S\">\n    <AdaptationSet contentType=\"video\" mimeType=\"video/mp4\" segmentAlignment=\"true\" startWithSAP=\"1\">\n      <ContentProtection schemeIdUri=\"urn:mpeg:dash:mp4protection:2011\" value=\"cbcs\" cenc:default_KID=\"7c745cac-571c-f7d7-4128-e25c83c9a84e\"/>\n      <ContentProtection schemeIdUri=\"urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed\"/>\n      <ContentProtection schemeIdUri=\"urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95\"/>\n      <SegmentTemplate timescale=\"1000\" duration=\"6000\" initialization=\"$RepresentationID$/init.mp4\" media=\"$RepresentationID$/seg_$Number$.m4s\"/>\n      <Representation id=\"v240\" bandwidth=\"400000\" width=\"426\" height=\"240\" codecs=\"avc1.42c01e\"/>\n      <Representation id=\"v360\" bandwidth=\"800000\" width=\"640\" height=\"360\" codecs=\"avc1.4d401e\"/>\n      <Representation id=\"v720\" bandwidth=\"2800000\" width=\"1280\" height=\"720\" codecs=\"avc1.64001f\"/>\n      <Representation id=\"v1080\" bandwidth=\"5000000\" width=\"1920\" height=\"1080\" codecs=\"avc1.640028\"/>\n    </AdaptationSet>\n    <AdaptationSet contentType=\"audio\" mimeType=\"audio/mp4\" lang=\"en\">\n      <ContentProtection schemeIdUri=\"urn:mpeg:dash:mp4protection:2011\" value=\"cbcs\" cenc:default_KID=\"7c745cac-571c-f7d7-4128-e25c83c9a84e\"/>\n      <ContentProtection schemeIdUri=\"urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed\"/>\n      <ContentProtection schemeIdUri=\"urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95\"/>\n      <SegmentTemplate timescale=\"48000\" initialization=\"$RepresentationID$/init.mp4\" media=\"$RepresentationID$/t$Time$.m4s\">\n        <SegmentTimeline>\n          <S t=\"0\" d=\"288000\" r=\"7\"/>\n        </SegmentTimeline>\n      </SegmentTemplate>\n      <Representation id=\"a1\" bandwidth=\"128000\" codecs=\"mp4a.40.2\" audioSamplingRate=\"48000\"/>\n    </AdaptationSet>\n  </Period>\n</MPD>\n"

import math
from urllib.parse import urljoin

MPD_URL = "https://cdn.example.com/lighthouse/dash/manifest.mpd"


# @step xml
def parse_xml(text):
    """Every element in document order as (name, attribute text, parent index)."""
    nodes, stack, i = [], [], 0
    while True:
        lt = text.find("<", i)
        if lt < 0:
            break
        if text.startswith("<!--", lt):
            end = text.find("-->", lt)
            if end < 0:
                break
            i = end + 3
            continue
        if text[lt + 1:lt + 2] == "?":
            end = text.find("?>", lt)
            if end < 0:
                break
            i = end + 2
            continue
        gt = text.find(">", lt)
        if gt < 0:
            raise ValueError("unfinished tag")
        i = gt + 1
        if text[lt + 1] == "/":
            stack.pop()
            continue
        self_closing = text[gt - 1] == "/"
        inner = text[lt + 1:gt - 1 if self_closing else gt]
        parts = inner.split(None, 1)
        raw = inner[len(parts[0]):] if parts else ""
        nodes.append((parts[0] if parts else "", raw, stack[-1] if stack else -1))  # @note A node remembers its parent, so "the children of this AdaptationSet" is a filter. Text, entities and namespaces are not handled: this is a small reader, not an XML parser.
        if not self_closing:
            stack.append(len(nodes) - 1)
    return nodes


def xattr(raw, name):
    """The value of name="..." inside a tag's attribute text. The name must follow a space, so d does not match id."""
    at = raw.find(f' {name}="')
    if at < 0:
        return ""
    start = at + len(name) + 3
    end = raw.find('"', start)
    return "" if end < 0 else raw[start:end]
# @end


# @step fill
def iso_seconds(s):
    """'PT1H2M3.5S' is 3723.5 seconds. Only hours, minutes and seconds are read."""
    if not s.startswith("PT"):
        return 0.0
    total, num = 0.0, ""
    for c in s[2:]:
        if c.isdigit() or c == ".":
            num += c
        else:
            total += float(num) * {"H": 3600, "M": 60}.get(c, 1)
            num = ""
    return total


def fill_template(t, rep_id, number, time):
    return t.replace("$RepresentationID$", rep_id).replace("$Number$", str(number)).replace("$Time$", str(time))  # @note The three names a player swaps for real values. A real parser also handles widths such as $Number%05d$.


def timeline_times(entries):
    """Entries are (t, d, r): t is where the entry starts (None means right after the one before), d is its length, r is how many times it repeats after the first."""
    times, nxt = [], 0
    for t, d, r in entries:
        at = nxt if t is None else t
        for _ in range(r + 1):  # @note r="7" means eight segments, not seven: the first plus seven repeats.
            times.append(at)
            at += d
        nxt = at
    return times
# @end


# @step mpd
def resolve(base, ref):
    return urljoin(base, ref)  # @note The standard library already joins relative links, so this listing does not repeat the by-hand version.


def parse_mpd(text, base):
    nodes = parse_xml(text)

    def kids(parent, name):
        return [i for i, n in enumerate(nodes) if n[2] == parent and n[0] == name]

    roots = [i for i, n in enumerate(nodes) if n[0] == "MPD"]
    if not roots:
        raise ValueError("not a manifest: no MPD element")
    root = roots[0]
    periods = kids(root, "Period")
    if not periods:
        raise ValueError("not a manifest: no Period element")
    duration = iso_seconds(xattr(nodes[root][1], "mediaPresentationDuration"))
    sets = []
    for a in kids(periods[0], "AdaptationSet"):
        protection = [(xattr(nodes[c][1], "schemeIdUri"), xattr(nodes[c][1], "value"), xattr(nodes[c][1], "cenc:default_KID").replace("-", "")) for c in kids(a, "ContentProtection")]
        reps = []
        for r in kids(a, "Representation"):
            tpls = kids(r, "SegmentTemplate") or kids(a, "SegmentTemplate")  # @note A template may sit on the Representation or be shared by the whole AdaptationSet. The nearest one wins.
            rid, raw = xattr(nodes[r][1], "id"), nodes[r][1]
            size = f"{xattr(raw, 'width')}x{xattr(raw, 'height')}" if xattr(raw, "width") else "-"
            init, urls = "", []
            if tpls:
                t = nodes[tpls[0]][1]
                timescale = float(xattr(t, "timescale") or 1)
                start_number = int(xattr(t, "startNumber") or 1)
                timelines = kids(tpls[0], "SegmentTimeline")
                if timelines:
                    entries = [(int(xattr(nodes[s][1], "t")) if xattr(nodes[s][1], "t") else None, int(xattr(nodes[s][1], "d")), int(xattr(nodes[s][1], "r") or 0)) for s in kids(timelines[0], "S")]
                    times = timeline_times(entries)
                else:
                    d = int(xattr(t, "duration"))
                    times = [k * d for k in range(math.ceil(duration * timescale / d))]  # @note With no timeline, every segment lasts exactly duration, so the count is the film length divided by it, rounded up.
                init = resolve(base, fill_template(xattr(t, "initialization"), rid, 0, 0))
                urls = [resolve(base, fill_template(xattr(t, "media"), rid, start_number + k, tm)) for k, tm in enumerate(times)]
            reps.append((rid, int(xattr(raw, "bandwidth")), size, init, urls))
        sets.append((xattr(nodes[a][1], "contentType"), xattr(nodes[a][1], "mimeType"), protection, reps))
    return xattr(nodes[root][1], "type"), duration, sets
# @end


kind, duration, sets = parse_mpd(MPD, MPD_URL)
print(f"mpd {kind} {duration:.3f}s")
for typ, mime, protection, reps in sets:
    print(f"set {typ} {mime}")
    for scheme, value, kid in protection:
        if scheme == "urn:mpeg:dash:mp4protection:2011":
            print(f"  protection scheme {value} kid {kid}")
        else:
            print(f"  protection system {scheme[9:]}")
    for rid, bandwidth, size, init, urls in reps:
        print(f"  rep {rid} {bandwidth} {size} segments {len(urls)}")
        print(f"    init {init}")
        print(f"    first {urls[0]}")
        print(f"    last {urls[-1]}")
for name, text in [("empty", ""), ("not xml", "hello")]:
    try:
        parse_mpd(text, MPD_URL)
        print(f"{name}: ok")
    except ValueError as e:
        print(f"{name}: error {e}")
