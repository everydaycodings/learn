// Checks lib/manifest.ts against the RFC 8216 section 8 example playlists, against the URL class built into Node for relative links,
// and against real output of ffmpeg 6.1.1 (HLS fragmented MP4 and DASH with a timeline), pasted below.
import assert from "node:assert/strict"
import { liveText, parseMasterNaive, LADDER, LIVE, MASTER, MEDIA, MEDIA_URL, MPD, MPD_URL, KID_UUID, KEY_ID, TRACE, TRACES, BANDWIDTHS, abrReport, dashReport, fillTemplate, hlsReport, isoSeconds, parseAttrs, parseAttrsNaive, parseMaster, parseMedia, parseMpd, parseXml, pick, resolve, simulate, timelineTimes } from "../manifest.ts"

// RFC 8216 section 8.1 and 8.4
const rfcMedia = "#EXTM3U\n#EXT-X-TARGETDURATION:10\n#EXT-X-VERSION:3\n#EXTINF:9.009,\nhttp://media.example.com/first.ts\n#EXTINF:9.009,\nhttp://media.example.com/second.ts\n#EXTINF:3.003,\nhttp://media.example.com/third.ts\n#EXT-X-ENDLIST\n"
const m1 = parseMedia(rfcMedia, "http://media.example.com/playlist.m3u8")
assert.equal(m1.targetDuration, 10); assert.equal(m1.segments.length, 3); assert.equal(m1.endList, true); assert.equal(m1.mediaSequence, 0)
assert.deepEqual(m1.segments.map((s) => s.duration), [9.009, 9.009, 3.003]); assert.equal(m1.segments[2].uri, "http://media.example.com/third.ts")
const rfcMaster = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1280000,AVERAGE-BANDWIDTH=1000000\nhttp://example.com/low.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2560000,AVERAGE-BANDWIDTH=2000000\nhttp://example.com/mid.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=7680000,AVERAGE-BANDWIDTH=6000000\nhttp://example.com/hi.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=65000,CODECS="mp4a.40.5"\nhttp://example.com/audio-only.m3u8\n'
const mm = parseMaster(rfcMaster, "http://example.com/master.m3u8")
assert.deepEqual(mm.variants.map((v) => v.bandwidth), [1280000, 2560000, 7680000, 65000]); assert.equal(mm.variants[3].codecs, "mp4a.40.5")
// RFC 8216 section 8.2: a live playlist, media sequence 2680, no end tag
const rfcLive = "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:8\n#EXT-X-MEDIA-SEQUENCE:2680\n\n#EXTINF:7.975,\nhttps://priv.example.com/fileSequence2680.ts\n#EXTINF:7.941,\nhttps://priv.example.com/fileSequence2681.ts\n#EXTINF:7.975,\nhttps://priv.example.com/fileSequence2682.ts\n"
const ml = parseMedia(rfcLive, "https://priv.example.com/live.m3u8")
assert.equal(ml.endList, false); assert.deepEqual(ml.segments.map((s) => s.seq), [2680, 2681, 2682])

// attribute lists: a comma inside quotes stays in the value
assert.deepEqual(parseAttrs('BANDWIDTH=1,CODECS="a,b",X=2'), [["BANDWIDTH", "1"], ["CODECS", "a,b"], ["X", "2"]])
assert.deepEqual(parseAttrs(""), [])
assert.notDeepEqual(parseAttrsNaive('BANDWIDTH=1,CODECS="a,b"').map((p) => p[0]), ["BANDWIDTH", "CODECS"]) // the naive split breaks CODECS in two
assert.equal(parseAttrs('URI="skd://x",KEYFORMAT="com.apple.streamingkeydelivery"')[1][1], "com.apple.streamingkeydelivery")

// relative links against the URL class (RFC 3986 behaviour) for the shapes a playlist uses
const base = "https://cdn.example.com/lighthouse/hls/v720/index.m3u8"
for (const ref of ["seg_0.m4s", "./seg_0.m4s", "../v360/index.m3u8", "../../dash/manifest.mpd", "/other/x.m4s", "//other.example.com/a.m4s", "https://a.example.com/x.m4s", "seg.m4s?token=1", "a/b/../c.m4s", "../../../../../x.m4s", "skd://abc", "data:text/plain;base64,AAAA"])
  assert.equal(resolve(base, ref), new URL(ref, base).href, ref)
assert.equal(resolve("https://cdn.example.com", "a.m4s"), "https://cdn.example.com/a.m4s")
assert.equal(resolve("not a url", "a.m4s"), "a.m4s")

// the lesson's own stream
const m = parseMaster(MASTER, "https://cdn.example.com/lighthouse/hls/master.m3u8")
assert.equal(m.variants.length, LADDER.length); assert.equal(m.variants[0].codecs, "avc1.42c01e,mp4a.40.2")
assert.equal(m.sessionKey!.uri, `skd://${KEY_ID}`); assert.equal(m.sessionKey!.keyformat, "com.apple.streamingkeydelivery")
const md = parseMedia(MEDIA, MEDIA_URL)
assert.equal(md.segments.length, 8); assert.equal(md.endList, true); assert.equal(md.map, "https://cdn.example.com/lighthouse/hls/v720/init.mp4")
assert.equal(parseMedia(LIVE, MEDIA_URL).segments[2].seq, 1202)
assert.equal(KID_UUID.split("-").join(""), KEY_ID)
// malformed input
for (const bad of ["", "\n", "#EXT-X-VERSION:3\nseg.ts\n", "hello"]) assert.throws(() => parseMaster(bad, MEDIA_URL), /not a playlist/)
assert.throws(() => parseMedia("#EXTM3U\n#EXTINF:6,\nseg.ts\n", MEDIA_URL), /TARGETDURATION/)
assert.throws(() => parseMaster("#EXTM3U\n#EXT-X-STREAM-INF:RESOLUTION=1x1\nv.m3u8\n", MEDIA_URL), /BANDWIDTH/)
assert.equal(parseMaster("#EXTM3U\r\n#EXT-X-STREAM-INF:BANDWIDTH=5\r\nv.m3u8\r\n", MASTER_BASE()).variants[0].uri, "https://cdn.example.com/lighthouse/hls/v.m3u8") // Windows line ends
function MASTER_BASE() { return "https://cdn.example.com/lighthouse/hls/master.m3u8" }

// ffmpeg 6.1.1 output, fragmented MP4 HLS: targetduration 2, four 2 s segments, EXT-X-MAP
const ffHls = '#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:2\n#EXT-X-MEDIA-SEQUENCE:0\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:2.000000,\nseg_0.m4s\n#EXTINF:2.000000,\nseg_1.m4s\n#EXTINF:2.000000,\nseg_2.m4s\n#EXTINF:2.000000,\nseg_3.m4s\n#EXT-X-ENDLIST\n'
const f = parseMedia(ffHls, "https://x.example.com/v.m3u8")
assert.equal(f.segments.length, 4); assert.equal(f.map, "https://x.example.com/init.mp4"); assert.equal(f.targetDuration, 2)
// ffmpeg 6.1.1 DASH: template inside the Representation, timeline S t=0 d=24576 r=3, a %05d number format we do not fill in
const ffMpd = '<?xml version="1.0" encoding="utf-8"?>\n<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" mediaPresentationDuration="PT8.0S" minBufferTime="PT4.0S">\n\t<ProgramInformation>\n\t</ProgramInformation>\n\t<Period id="0" start="PT0.0S">\n\t\t<AdaptationSet id="0" contentType="video" startWithSAP="1">\n\t\t\t<Representation id="0" mimeType="video/mp4" codecs="avc1.f4000c" bandwidth="200000" width="320" height="180" sar="1:1">\n\t\t\t\t<SegmentTemplate timescale="12288" initialization="init-stream$RepresentationID$.m4s" media="chunk-stream$RepresentationID$-$Number%05d$.m4s" startNumber="1">\n\t\t\t\t\t<SegmentTimeline>\n\t\t\t\t\t\t<S t="0" d="24576" r="3" />\n\t\t\t\t\t</SegmentTimeline>\n\t\t\t\t</SegmentTemplate>\n\t\t\t</Representation>\n\t\t</AdaptationSet>\n\t</Period>\n</MPD>\n'
const fm = parseMpd(ffMpd, "https://x.example.com/out.mpd")
assert.equal(fm.duration, 8); assert.equal(fm.sets[0].reps[0].urls.length, 4); assert.equal(fm.sets[0].reps[0].init, "https://x.example.com/init-stream0.m4s")
assert.equal(fm.sets[0].reps[0].size, "320x180")

// DASH pieces
assert.equal(isoSeconds("PT48S"), 48); assert.equal(isoSeconds("PT1H2M3.5S"), 3723.5); assert.equal(isoSeconds("P1D"), 0); assert.equal(isoSeconds("PT"), 0)
assert.equal(fillTemplate("$RepresentationID$/seg_$Number$_$Time$.m4s", "v720", 3, 12000), "v720/seg_3_12000.m4s")
assert.deepEqual(timelineTimes([[0, 6, 2]]), [0, 6, 12])
assert.deepEqual(timelineTimes([[0, 6, 1], [null, 4, 0]]), [0, 6, 12])
assert.deepEqual(timelineTimes([[0, 6, 0], [30, 6, 0]]), [0, 30]) // a gap: the timeline says where each segment starts
assert.deepEqual(timelineTimes([]), [])
const x = parseXml('<a x="1"><!-- c --><b y="2"/><c><d/></c></a>')
assert.deepEqual(x.map((n) => [n.name, n.parent]), [["a", -1], ["b", 0], ["c", 0], ["d", 2]])
const mpd = parseMpd(MPD, MPD_URL)
assert.equal(mpd.sets.length, 2); assert.equal(mpd.sets[0].reps.length, 4); assert.equal(mpd.sets[0].reps[0].urls.length, 8); assert.equal(mpd.sets[1].reps[0].urls[7], "https://cdn.example.com/lighthouse/dash/a1/t2016000.m4s")
assert.equal(mpd.sets[0].protection[0].kid, KEY_ID); assert.equal(mpd.sets[0].protection[0].value, "cbcs")
assert.throws(() => parseMpd("", MPD_URL), /no MPD/)
assert.throws(() => parseXml("<a"), /unfinished/)

// choosing a rendition
assert.equal(pick(BANDWIDTHS, 6000000, 20, 1, false), 3); assert.equal(pick(BANDWIDTHS, 6000000, 20, 0.8, false), 2)
assert.equal(pick(BANDWIDTHS, 6000000, 3, 1, true), 0); assert.equal(pick(BANDWIDTHS, 1, 20, 1, false), 0)
const naive = simulate(TRACE, 1, false), careful = simulate(TRACE, 0.8, true)
assert.deepEqual(naive.steps.map((s) => s.rung), [0, 3, 3, 3, 1, 1, 1, 3])
// by hand: segment 3 is 5 Mbit/s x 6 s = 30 Mbit, at 1.2 Mbit/s that takes 25 s; 8 s were buffered, so 17 s stall
assert.ok(Math.abs(naive.steps[3].seconds - 25) < 1e-9)
assert.ok(Math.abs(naive.stall - 17) < 1e-9); assert.equal(careful.stall, 0); assert.deepEqual(careful.steps.map((s) => s.rung), [0, 0, 2, 2, 0, 1, 1, 2])
assert.equal(pick(BANDWIDTHS, 6000000, 7, 0.8, true), 0); assert.equal(pick(BANDWIDTHS, 6000000, 8, 0.8, true), 2)
assert.ok(TRACES.every((t) => t.trace.length === 8))
assert.equal(simulate([], 1, true).steps.length, 0)
assert.ok(simulate(TRACE, 1, false).steps.every((s) => s.after <= 30))
assert.ok(hlsReport().length > 0 && dashReport().length > 0 && abrReport().length > 0)
// the naive reader: wrong on a comma in quotes, on Windows line ends, and it accepts a web page
const naiveMaster = parseMasterNaive(MASTER, MASTER_BASE())
assert.equal(naiveMaster.variants[0].codecs, "avc1.42c01e"); assert.notEqual(naiveMaster.variants[0].codecs, m.variants[0].codecs)
assert.ok(parseMasterNaive("#EXTM3U\r\n#EXT-X-STREAM-INF:BANDWIDTH=5\r\nv.m3u8\r\n", MASTER_BASE()).variants[0].uri.endsWith("\r"))
assert.equal(parseMasterNaive("<html>404</html>", MASTER_BASE()).variants.length, 0)
assert.equal(liveText(1200), LIVE); assert.deepEqual(parseMedia(liveText(1201), MEDIA_URL).segments.map((s) => s.seq), [1201, 1202, 1203])
console.log("manifest ok")
