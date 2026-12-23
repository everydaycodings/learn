// Reading the playlists behind a stream. Every number and line in the "Reading an HLS and a DASH manifest" lesson comes from here.
// HLS follows RFC 8216 and the rfc8216bis draft; DASH follows the MPD fields as documented in the DASH-IF Interoperability Points v4.3.
// Simplified on purpose: URL resolution is a subset of RFC 3986, and the XML reader handles elements and double-quoted attributes only.

export const KEY_ID = "7c745cac571cf7d74128e25c83c9a84e"
export const KID_UUID = "7c745cac-571c-f7d7-4128-e25c83c9a84e"
export const SEG_SECONDS = 6
export const MASTER_URL = "https://cdn.example.com/lighthouse/hls/master.m3u8"
export const MEDIA_URL = "https://cdn.example.com/lighthouse/hls/v720/index.m3u8"
export const MPD_URL = "https://cdn.example.com/lighthouse/dash/manifest.mpd"
export const WIDEVINE = "edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"
export const PLAYREADY = "9a04f079-9840-4286-ab92-e65be0885f95"
export const SYSTEM_NAMES: Record<string, string> = { [WIDEVINE]: "Widevine", [PLAYREADY]: "PlayReady" }

export const LADDER = [
  { name: "240p", bandwidth: 400000, average: 330000, width: 426, height: 240, codecs: "avc1.42c01e,mp4a.40.2", id: "v240" },
  { name: "360p", bandwidth: 800000, average: 700000, width: 640, height: 360, codecs: "avc1.4d401e,mp4a.40.2", id: "v360" },
  { name: "720p", bandwidth: 2800000, average: 2400000, width: 1280, height: 720, codecs: "avc1.64001f,mp4a.40.2", id: "v720" },
  { name: "1080p", bandwidth: 5000000, average: 4300000, width: 1920, height: 1080, codecs: "avc1.640028,mp4a.40.2", id: "v1080" },
]

const KEY_LINE = `METHOD=SAMPLE-AES,URI="skd://${KEY_ID}",KEYFORMAT="com.apple.streamingkeydelivery",KEYFORMATVERSIONS="1"`

export const MASTER = [
  "#EXTM3U",
  "#EXT-X-VERSION:7",
  "#EXT-X-INDEPENDENT-SEGMENTS",
  `#EXT-X-SESSION-KEY:${KEY_LINE}`,
  ...LADDER.flatMap((r) => [
    `#EXT-X-STREAM-INF:BANDWIDTH=${r.bandwidth},AVERAGE-BANDWIDTH=${r.average},RESOLUTION=${r.width}x${r.height},CODECS="${r.codecs}",FRAME-RATE=24.000`,
    `${r.id}/index.m3u8`,
  ]),
  "",
].join("\n")

export const MEDIA = [
  "#EXTM3U",
  "#EXT-X-VERSION:7",
  "#EXT-X-TARGETDURATION:6",
  "#EXT-X-MEDIA-SEQUENCE:0",
  "#EXT-X-PLAYLIST-TYPE:VOD",
  `#EXT-X-KEY:${KEY_LINE}`,
  '#EXT-X-MAP:URI="init.mp4"',
  ...Array.from({ length: 8 }, (_, i) => `#EXTINF:6.000,\nseg_${i}.m4s`),
  "#EXT-X-ENDLIST",
  "",
].join("\n")

// The same stream while it is still being made: a window of three segments and no end tag. Each 6 seconds the window moves on by one.
export const liveText = (first: number) => [
  "#EXTM3U",
  "#EXT-X-VERSION:7",
  "#EXT-X-TARGETDURATION:6",
  `#EXT-X-MEDIA-SEQUENCE:${first}`,
  '#EXT-X-MAP:URI="init.mp4"',
  ...[first, first + 1, first + 2].map((n) => `#EXTINF:6.000,\nseg_${n}.m4s`),
  "",
].join("\n")
export const LIVE = liveText(1200)

const PROTECTION = [
  `      <ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cbcs" cenc:default_KID="${KID_UUID}"/>`,
  `      <ContentProtection schemeIdUri="urn:uuid:${WIDEVINE}"/>`,
  `      <ContentProtection schemeIdUri="urn:uuid:${PLAYREADY}"/>`,
]

export const MPD = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" xmlns:cenc="urn:mpeg:cenc:2013" profiles="urn:mpeg:dash:profile:isoff-live:2011" type="static" mediaPresentationDuration="PT48S" minBufferTime="PT4S">',
  '  <Period id="1" start="PT0S">',
  '    <AdaptationSet contentType="video" mimeType="video/mp4" segmentAlignment="true" startWithSAP="1">',
  ...PROTECTION,
  '      <SegmentTemplate timescale="1000" duration="6000" initialization="$RepresentationID$/init.mp4" media="$RepresentationID$/seg_$Number$.m4s"/>',
  ...LADDER.map((r) => `      <Representation id="${r.id}" bandwidth="${r.bandwidth}" width="${r.width}" height="${r.height}" codecs="${r.codecs.split(",")[0]}"/>`),
  "    </AdaptationSet>",
  '    <AdaptationSet contentType="audio" mimeType="audio/mp4" lang="en">',
  ...PROTECTION,
  '      <SegmentTemplate timescale="48000" initialization="$RepresentationID$/init.mp4" media="$RepresentationID$/t$Time$.m4s">',
  "        <SegmentTimeline>",
  '          <S t="0" d="288000" r="7"/>',
  "        </SegmentTimeline>",
  "      </SegmentTemplate>",
  '      <Representation id="a1" bandwidth="128000" codecs="mp4a.40.2" audioSamplingRate="48000"/>',
  "    </AdaptationSet>",
  "  </Period>",
  "</MPD>",
  "",
].join("\n")

// ---- HLS ----

export type Pairs = [string, string][]

// "A=1,B=\"x,y\"" -> [["A","1"],["B","x,y"]]. A comma inside quotes does not end the value.
export function parseAttrs(s: string): Pairs {
  const out: Pairs = []
  let i = 0
  while (i < s.length) {
    const eq = s.indexOf("=", i)
    if (eq < 0) break
    const key = s.slice(i, eq).trim()
    let value: string
    if (s[eq + 1] === '"') {
      const close = s.indexOf('"', eq + 2)
      const end = close < 0 ? s.length : close
      value = s.slice(eq + 2, end)
      i = end + 2
    } else {
      const comma = s.indexOf(",", eq + 1)
      const end = comma < 0 ? s.length : comma
      value = s.slice(eq + 1, end)
      i = end + 1
    }
    out.push([key, value])
  }
  return out
}

// What a first attempt does: split on every comma. It cuts CODECS in two.
export function parseAttrsNaive(s: string): Pairs {
  return s.split(",").map((p) => { const k = p.indexOf("="); return k < 0 ? [p, ""] : [p.slice(0, k), p.slice(k + 1).replace(/^"|"$/g, "")] })
}

export function attr(p: Pairs, name: string): string {
  const hit = p.find(([k]) => k === name)
  return hit ? hit[1] : ""
}

// A simplified RFC 3986 join: absolute stays, "//host/x" takes the scheme, "/x" takes the host, "a/b" and "../b" start from the base's folder.
// Not handled: a reference that is only a query, empty references, user info and ports with odd characters.
export function resolve(base: string, ref: string): string {
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(ref)) return ref
  const m = /^([a-zA-Z][a-zA-Z0-9+.-]*:)\/\/([^/?#]*)([^?#]*)/.exec(base)
  if (!m) return ref
  const scheme = m[1], host = m[2], path = m[3] || "/"
  if (ref.startsWith("//")) return scheme + ref
  const q = ref.search(/[?#]/)
  const rp = q < 0 ? ref : ref.slice(0, q)
  const rest = q < 0 ? "" : ref.slice(q)
  const merged = rp.startsWith("/") ? rp : path.slice(0, path.lastIndexOf("/") + 1) + rp
  const out: string[] = []
  const segs = merged.split("/")
  segs.forEach((s, i) => {
    const last = i === segs.length - 1
    if (s === ".") { if (last) out.push("") }
    else if (s === "..") { if (out.length > 1) out.pop(); if (last) out.push("") }
    else out.push(s)
  })
  return scheme + "//" + host + out.join("/") + rest
}

export type KeyInfo = { method: string; uri: string; keyformat: string }
export type Variant = { bandwidth: number; resolution: string; codecs: string; uri: string }
export type Master = { variants: Variant[]; sessionKey: KeyInfo | null }
export type Segment = { seq: number; duration: number; uri: string }
export type Media = { targetDuration: number; mediaSequence: number; endList: boolean; map: string; key: KeyInfo | null; segments: Segment[] }

function lines(text: string): string[] {
  const all = text.split(/\r?\n/).map((l) => l.trim())
  if (all[0] !== "#EXTM3U") throw new Error("not a playlist: the first line is not #EXTM3U")
  return all.slice(1).filter((l) => l !== "")
}
const keyOf = (v: string): KeyInfo => { const a = parseAttrs(v); return { method: attr(a, "METHOD"), uri: attr(a, "URI"), keyformat: attr(a, "KEYFORMAT") || "identity" } }

export function parseMaster(text: string, base: string): Master {
  const out: Master = { variants: [], sessionKey: null }
  let pending: Pairs | null = null
  for (const l of lines(text)) {
    if (l.startsWith("#EXT-X-STREAM-INF:")) pending = parseAttrs(l.slice(18))
    else if (l.startsWith("#EXT-X-SESSION-KEY:")) out.sessionKey = keyOf(l.slice(19))
    else if (!l.startsWith("#") && pending) {
      const bw = attr(pending, "BANDWIDTH")
      if (!bw) throw new Error("EXT-X-STREAM-INF without BANDWIDTH")
      out.variants.push({ bandwidth: Number(bw), resolution: attr(pending, "RESOLUTION"), codecs: attr(pending, "CODECS"), uri: resolve(base, l) })
      pending = null
    }
  }
  return out
}

// What a first attempt does: no #EXTM3U check, no trimming, every comma splits. It never fails, and it is wrong.
export function parseMasterNaive(text: string, base: string): Master {
  const out: Master = { variants: [], sessionKey: null }
  let pending: Pairs | null = null
  for (const l of text.split("\n")) {
    if (l.startsWith("#EXT-X-STREAM-INF:")) pending = parseAttrsNaive(l.slice(18))
    else if (!l.startsWith("#") && l !== "" && pending) {
      out.variants.push({ bandwidth: Number(attr(pending, "BANDWIDTH")), resolution: attr(pending, "RESOLUTION"), codecs: attr(pending, "CODECS"), uri: resolve(base, l) })
      pending = null
    }
  }
  return out
}

export function parseMedia(text: string, base: string): Media {
  const out: Media = { targetDuration: 0, mediaSequence: 0, endList: false, map: "", key: null, segments: [] }
  let dur = -1
  for (const l of lines(text)) {
    if (l.startsWith("#EXT-X-TARGETDURATION:")) out.targetDuration = Number(l.slice(22))
    else if (l.startsWith("#EXT-X-MEDIA-SEQUENCE:")) out.mediaSequence = Number(l.slice(22))
    else if (l.startsWith("#EXT-X-KEY:")) out.key = keyOf(l.slice(11))
    else if (l.startsWith("#EXT-X-MAP:")) out.map = resolve(base, attr(parseAttrs(l.slice(11)), "URI"))
    else if (l.startsWith("#EXTINF:")) dur = parseFloat(l.slice(8))
    else if (l === "#EXT-X-ENDLIST") out.endList = true
    else if (!l.startsWith("#") && dur >= 0) {
      out.segments.push({ seq: out.mediaSequence + out.segments.length, duration: dur, uri: resolve(base, l) })
      dur = -1
    }
  }
  if (out.targetDuration === 0) throw new Error("media playlist without EXT-X-TARGETDURATION")
  return out
}

export function hlsReport(): string {
  const o: string[] = []
  const m = parseMaster(MASTER, MASTER_URL)
  o.push(`variants ${m.variants.length}`)
  for (const v of m.variants) o.push(`  ${v.bandwidth} ${v.resolution} ${v.codecs} ${v.uri}`)
  o.push(`session key: ${m.sessionKey!.method} ${m.sessionKey!.uri} ${m.sessionKey!.keyformat}`)
  const p = parseMedia(MEDIA, MEDIA_URL)
  const total = p.segments.reduce((a, s) => a + s.duration, 0)
  o.push(`media: target ${p.targetDuration} sequence ${p.mediaSequence} ${p.endList ? "vod" : "live"} segments ${p.segments.length} total ${total.toFixed(3)}s`)
  o.push(`init ${p.map}`)
  for (const s of [p.segments[0], p.segments[p.segments.length - 1]]) o.push(`seg ${s.seq} ${s.duration.toFixed(3)} ${s.uri}`)
  const live = parseMedia(LIVE, MEDIA_URL)
  o.push(`live: sequence ${live.mediaSequence} to ${live.segments[live.segments.length - 1].seq} ${live.endList ? "vod" : "live"}`)
  for (const [name, text] of [["empty", ""], ["no tag", "#EXT-X-VERSION:7\nseg.m4s\n"], ["no bandwidth", '#EXTM3U\n#EXT-X-STREAM-INF:CODECS="avc1.42c01e,mp4a.40.2"\nv.m3u8\n']] as const) {
    try { parseMaster(text, MASTER_URL); o.push(`${name}: ok`) } catch (e) { o.push(`${name}: error ${(e as Error).message}`) }
  }
  return o.join("\n")
}

// ---- DASH ----

export type XNode = { name: string; attrs: Pairs; parent: number }

// A tiny reader: elements and double-quoted attributes. Text, entities, CDATA and namespaces are not handled.
export function parseXml(text: string): XNode[] {
  const nodes: XNode[] = []
  const stack: number[] = []
  let i = 0
  while (i < text.length) {
    const lt = text.indexOf("<", i)
    if (lt < 0) break
    if (text.startsWith("<!--", lt)) { i = text.indexOf("-->", lt) + 3; continue }
    if (text[lt + 1] === "?") { i = text.indexOf("?>", lt) + 2; continue }
    const gt = text.indexOf(">", lt)
    if (gt < 0) throw new Error("unfinished tag")
    i = gt + 1
    if (text[lt + 1] === "/") { stack.pop(); continue }
    const self = text[gt - 1] === "/"
    const inner = text.slice(lt + 1, self ? gt - 1 : gt)
    const sp = inner.search(/\s/)
    const name = sp < 0 ? inner : inner.slice(0, sp)
    const attrs: Pairs = []
    const re = /([\w:.-]+)="([^"]*)"/g
    let a: RegExpExecArray | null
    while ((a = re.exec(sp < 0 ? "" : inner.slice(sp)))) attrs.push([a[1], a[2]])
    nodes.push({ name, attrs, parent: stack.length ? stack[stack.length - 1] : -1 })
    if (!self) stack.push(nodes.length - 1)
  }
  return nodes
}

// "PT1H2M3.5S" -> seconds. Only the time part (hours, minutes, seconds) is read.
export function isoSeconds(s: string): number {
  if (!s.startsWith("PT")) return 0
  let total = 0, num = ""
  for (const c of s.slice(2)) {
    if (c >= "0" && c <= "9" || c === ".") num += c
    else { total += Number(num) * (c === "H" ? 3600 : c === "M" ? 60 : 1); num = "" }
  }
  return total
}

// Fill in $RepresentationID$, $Number$ and $Time$ (without the %05d forms).
export function fillTemplate(t: string, id: string, number: number, time: number): string {
  return t.split("$RepresentationID$").join(id).split("$Number$").join(String(number)).split("$Time$").join(String(time))
}

// SegmentTimeline entries [t, d, r] -> start time of each segment. t is null when the entry continues from the one before. r repeats d, r more times.
export function timelineTimes(entries: [number | null, number, number][]): number[] {
  const out: number[] = []
  let next = 0
  for (const [t, d, r] of entries) {
    let at = t === null ? next : t
    for (let k = 0; k <= r; k++) { out.push(at); at += d }
    next = at
  }
  return out
}

export type Rep = { id: string; bandwidth: number; size: string; init: string; urls: string[] }
export type Protection = { scheme: string; value: string; kid: string }
export type ASet = { type: string; mime: string; protection: Protection[]; reps: Rep[] }
export type Mpd = { kind: string; duration: number; sets: ASet[] }

export function parseMpd(text: string, base: string): Mpd {
  const nodes = parseXml(text)
  const root = nodes.findIndex((n) => n.name === "MPD")
  if (root < 0) throw new Error("not a manifest: no MPD element")
  const kids = (parent: number, name: string) => nodes.map((n, i) => ({ n, i })).filter((x) => x.n.parent === parent && x.n.name === name)
  const duration = isoSeconds(attr(nodes[root].attrs, "mediaPresentationDuration"))
  const sets: ASet[] = []
  const period = kids(root, "Period")[0]
  if (!period) throw new Error("not a manifest: no Period element")
  for (const as of kids(period.i, "AdaptationSet")) {
    const protection = kids(as.i, "ContentProtection").map(({ n }) => ({ scheme: attr(n.attrs, "schemeIdUri"), value: attr(n.attrs, "value"), kid: attr(n.attrs, "cenc:default_KID").split("-").join("") }))
    const reps: Rep[] = []
    for (const r of kids(as.i, "Representation")) {
      const tpl = kids(r.i, "SegmentTemplate")[0] ?? kids(as.i, "SegmentTemplate")[0]
      const id = attr(r.n.attrs, "id")
      const w = attr(r.n.attrs, "width"), h = attr(r.n.attrs, "height")
      const rep: Rep = { id, bandwidth: Number(attr(r.n.attrs, "bandwidth")), size: w ? `${w}x${h}` : "-", init: "", urls: [] }
      if (tpl) {
        const ta = tpl.n.attrs
        const timescale = Number(attr(ta, "timescale") || 1)
        rep.init = resolve(base, fillTemplate(attr(ta, "initialization"), id, 0, 0))
        const media = attr(ta, "media")
        const start = Number(attr(ta, "startNumber") || 1)
        const entries = kids(kids(tpl.i, "SegmentTimeline")[0]?.i ?? -2, "S").map(({ n }): [number | null, number, number] => [attr(n.attrs, "t") ? Number(attr(n.attrs, "t")) : null, Number(attr(n.attrs, "d")), Number(attr(n.attrs, "r") || 0)])
        const times = entries.length ? timelineTimes(entries) : Array.from({ length: Math.ceil((duration * timescale) / Number(attr(ta, "duration"))) }, (_, k) => k * Number(attr(ta, "duration")))
        rep.urls = times.map((t, k) => resolve(base, fillTemplate(media, id, start + k, t)))
      }
      reps.push(rep)
    }
    sets.push({ type: attr(as.n.attrs, "contentType"), mime: attr(as.n.attrs, "mimeType"), protection, reps })
  }
  return { kind: attr(nodes[root].attrs, "type"), duration, sets }
}

export function dashReport(): string {
  const o: string[] = []
  const m = parseMpd(MPD, MPD_URL)
  o.push(`mpd ${m.kind} ${m.duration.toFixed(3)}s`)
  for (const s of m.sets) {
    o.push(`set ${s.type} ${s.mime}`)
    for (const p of s.protection) {
      if (p.scheme === "urn:mpeg:dash:mp4protection:2011") o.push(`  protection scheme ${p.value} kid ${p.kid}`)
      else o.push(`  protection system ${p.scheme.slice(9)}`)
    }
    for (const r of s.reps) {
      o.push(`  rep ${r.id} ${r.bandwidth} ${r.size} segments ${r.urls.length}`)
      o.push(`    init ${r.init}`)
      o.push(`    first ${r.urls[0]}`)
      o.push(`    last ${r.urls[r.urls.length - 1]}`)
    }
  }
  for (const [name, text] of [["empty", ""], ["not xml", "hello"]] as const) {
    try { parseMpd(text, MPD_URL); o.push(`${name}: ok`) } catch (e) { o.push(`${name}: error ${(e as Error).message}`) }
  }
  return o.join("\n")
}

// ---- choosing a rendition ----

export const BANDWIDTHS = LADDER.map((r) => r.bandwidth)
export const TRACE = [6000000, 6000000, 6000000, 1200000, 1200000, 1200000, 5000000, 6000000] // bits per second while each segment downloads
export const TRACES = [
  { id: "drop", name: "Speed drops", trace: TRACE },
  { id: "flap", name: "Speed flaps", trace: [6, 1.2, 6, 1.2, 6, 1.2, 6, 1.2].map((x) => x * 1000000) },
  { id: "steady", name: "Steady 4 Mbit/s", trace: [4, 4, 4, 4, 4, 4, 4, 4].map((x) => x * 1000000) },
]
export const MAX_BUFFER = 30
export const LOW_BUFFER = 8

// Highest rung whose bandwidth fits under throughput times the margin. With the buffer rule, under 8 seconds buffered means the lowest rung.
export function pick(ladder: number[], throughput: number, buffer: number, margin: number, bufferRule: boolean): number {
  if (bufferRule && buffer < LOW_BUFFER) return 0
  let best = 0
  ladder.forEach((b, i) => { if (b <= throughput * margin) best = i })
  return best
}

export type Step = { rung: number; seconds: number; before: number; after: number; stall: number }
export type Run = { steps: Step[]; stall: number; switches: number; mean: number }

// One download per segment. The first is always the lowest rung. The estimate for the next choice is the speed the last segment saw.
export function simulate(trace: number[], margin: number, bufferRule: boolean): Run {
  let buffer = 0, estimate = 0, stallTotal = 0
  const steps: Step[] = []
  trace.forEach((bps, i) => {
    const rung = i === 0 ? 0 : pick(BANDWIDTHS, estimate, buffer, margin, bufferRule)
    const seconds = (BANDWIDTHS[rung] * SEG_SECONDS) / bps
    const before = buffer
    let stall = 0
    if (i > 0) { if (seconds > buffer) { stall = seconds - buffer; buffer = 0 } else buffer -= seconds }
    buffer = Math.min(buffer + SEG_SECONDS, MAX_BUFFER)
    stallTotal += stall
    estimate = bps
    steps.push({ rung, seconds, before, after: buffer, stall })
  })
  const switches = steps.filter((s, i) => i > 0 && s.rung !== steps[i - 1].rung).length
  return { steps, stall: stallTotal, switches, mean: steps.reduce((a, s) => a + BANDWIDTHS[s.rung], 0) / steps.length }
}

export function abrReport(): string {
  const o: string[] = []
  for (const [t, b] of [[6000000, 20], [6000000, 7], [1200000, 20], [1200000, 3], [300000, 20]]) o.push(`throughput ${t} buffer ${b} -> ${BANDWIDTHS[pick(BANDWIDTHS, t, b, 0.8, true)]}`)
  for (const [name, margin, rule] of [["naive", 1, false], ["careful", 0.8, true]] as const) {
    const r = simulate(TRACE, margin, rule)
    o.push(`${name}: picks ${r.steps.map((s) => s.rung).join("")} stall ${r.stall.toFixed(1)}s switches ${r.switches}`)
  }
  return o.join("\n")
}
