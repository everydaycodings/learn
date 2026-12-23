// Read an HLS playlist: attribute lists with quoted commas, relative links, a master playlist and a media playlist, and bad input.
// Run with: node hls-parse.ts
const MASTER = "#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-INDEPENDENT-SEGMENTS\n#EXT-X-SESSION-KEY:METHOD=SAMPLE-AES,URI=\"skd://7c745cac571cf7d74128e25c83c9a84e\",KEYFORMAT=\"com.apple.streamingkeydelivery\",KEYFORMATVERSIONS=\"1\"\n#EXT-X-STREAM-INF:BANDWIDTH=400000,AVERAGE-BANDWIDTH=330000,RESOLUTION=426x240,CODECS=\"avc1.42c01e,mp4a.40.2\",FRAME-RATE=24.000\nv240/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=800000,AVERAGE-BANDWIDTH=700000,RESOLUTION=640x360,CODECS=\"avc1.4d401e,mp4a.40.2\",FRAME-RATE=24.000\nv360/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2800000,AVERAGE-BANDWIDTH=2400000,RESOLUTION=1280x720,CODECS=\"avc1.64001f,mp4a.40.2\",FRAME-RATE=24.000\nv720/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=5000000,AVERAGE-BANDWIDTH=4300000,RESOLUTION=1920x1080,CODECS=\"avc1.640028,mp4a.40.2\",FRAME-RATE=24.000\nv1080/index.m3u8\n"
const MEDIA = "#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:6\n#EXT-X-MEDIA-SEQUENCE:0\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI=\"skd://7c745cac571cf7d74128e25c83c9a84e\",KEYFORMAT=\"com.apple.streamingkeydelivery\",KEYFORMATVERSIONS=\"1\"\n#EXT-X-MAP:URI=\"init.mp4\"\n#EXTINF:6.000,\nseg_0.m4s\n#EXTINF:6.000,\nseg_1.m4s\n#EXTINF:6.000,\nseg_2.m4s\n#EXTINF:6.000,\nseg_3.m4s\n#EXTINF:6.000,\nseg_4.m4s\n#EXTINF:6.000,\nseg_5.m4s\n#EXTINF:6.000,\nseg_6.m4s\n#EXTINF:6.000,\nseg_7.m4s\n#EXT-X-ENDLIST\n"
const LIVE = "#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:6\n#EXT-X-MEDIA-SEQUENCE:1200\n#EXT-X-MAP:URI=\"init.mp4\"\n#EXTINF:6.000,\nseg_1200.m4s\n#EXTINF:6.000,\nseg_1201.m4s\n#EXTINF:6.000,\nseg_1202.m4s\n"
const MASTER_URL = "https://cdn.example.com/lighthouse/hls/master.m3u8"
const MEDIA_URL = "https://cdn.example.com/lighthouse/hls/v720/index.m3u8"

// @step attrs
function attr(list: string, name: string): string {
  let i = 0
  while (i < list.length) {
    const eq = list.indexOf("=", i)
    if (eq < 0) break
    const quoted = list[eq + 1] === '"'
    const from = eq + (quoted ? 2 : 1)
    let end = list.indexOf(quoted ? '"' : ",", from) // @note A quoted value runs to its closing quote, so a comma inside it, as in CODECS="avc1.42c01e,mp4a.40.2", does not end it.
    if (end < 0) end = list.length
    if (list.slice(i, eq) === name) return list.slice(from, end)
    i = end + (quoted ? 2 : 1)
  }
  return ""
}
// @end

// @step resolve
function schemeEnd(s: string): number {
  if (!/[a-zA-Z]/.test(s[0] ?? "")) return -1
  for (let i = 1; i < s.length; i++) {
    if (s[i] === ":") return i
    if (!/[a-zA-Z0-9+.-]/.test(s[i])) return -1
  }
  return -1
}

function resolve(base: string, ref: string): string {
  if (schemeEnd(ref) >= 0) return ref // @note A link that starts with a scheme such as https: or skd: is already complete.
  const b = schemeEnd(base)
  if (b < 0 || base.slice(b, b + 3) !== "://") return ref
  let hostEnd = b + 3
  while (hostEnd < base.length && !"/?#".includes(base[hostEnd])) hostEnd++
  if (ref.startsWith("//")) return base.slice(0, b + 1) + ref
  let pathEnd = hostEnd
  while (pathEnd < base.length && !"?#".includes(base[pathEnd])) pathEnd++
  const path = base.slice(hostEnd, pathEnd) || "/"
  let cut = 0
  while (cut < ref.length && !"?#".includes(ref[cut])) cut++
  const merged = ref.startsWith("/") ? ref.slice(0, cut) : path.slice(0, path.lastIndexOf("/") + 1) + ref.slice(0, cut) // @note A link without a leading slash starts from the folder of the playlist that holds it.
  const out: string[] = []
  const segs = merged.split("/")
  segs.forEach((s, i) => {
    const last = i === segs.length - 1
    if (s === ".") { if (last) out.push("") }
    else if (s === "..") { if (out.length > 1) out.pop(); if (last) out.push("") } // @note Two dots mean go up one folder, but never above the root.
    else out.push(s)
  })
  return base.slice(0, hostEnd) + out.join("/") + ref.slice(cut)
}
// @end

// @step master
function playlistLines(text: string): string[] {
  const all = text.split("\n").map((l) => l.trim())
  if (all[0] !== "#EXTM3U") throw new Error("not a playlist: the first line is not #EXTM3U") // @note Every playlist must start with #EXTM3U. An empty file or a web page fails here.
  return all.slice(1).filter((l) => l !== "")
}

function parseMaster(text: string, base: string) {
  const variants: { bandwidth: number; resolution: string; codecs: string; uri: string }[] = []
  let sessionKey = ""
  let pending: string | null = null
  for (const l of playlistLines(text)) {
    if (l.startsWith("#EXT-X-STREAM-INF:")) pending = l.slice(18)
    else if (l.startsWith("#EXT-X-SESSION-KEY:")) sessionKey = l.slice(19)
    else if (!l.startsWith("#") && pending !== null) { // @note The line after a STREAM-INF tag is the address of that rendition's own playlist.
      const bandwidth = attr(pending, "BANDWIDTH")
      if (bandwidth === "") throw new Error("EXT-X-STREAM-INF without BANDWIDTH")
      variants.push({ bandwidth: Number(bandwidth), resolution: attr(pending, "RESOLUTION"), codecs: attr(pending, "CODECS"), uri: resolve(base, l) })
      pending = null
    }
  }
  return { variants, sessionKey }
}
// @end

// @step media
function parseMedia(text: string, base: string) {
  let target = 0, sequence = 0, ended = false, init = "", duration = -1
  const segments: { seq: number; duration: number; uri: string }[] = []
  for (const l of playlistLines(text)) {
    if (l.startsWith("#EXT-X-TARGETDURATION:")) target = Number(l.slice(22))
    else if (l.startsWith("#EXT-X-MEDIA-SEQUENCE:")) sequence = Number(l.slice(22))
    else if (l.startsWith("#EXT-X-MAP:")) init = resolve(base, attr(l.slice(11), "URI")) // @note For fragmented MP4 the map line names the init segment (ftyp and moov) that comes before every media segment.
    else if (l.startsWith("#EXTINF:")) duration = parseFloat(l.slice(8))
    else if (l === "#EXT-X-ENDLIST") ended = true // @note No end tag means the stream is live: more segments will appear and the player must reload the playlist.
    else if (!l.startsWith("#") && duration >= 0) {
      segments.push({ seq: sequence + segments.length, duration, uri: resolve(base, l) }) // @note A segment's number is the playlist's media sequence plus its place in the list.
      duration = -1
    }
  }
  if (target === 0) throw new Error("media playlist without EXT-X-TARGETDURATION")
  return { target, sequence, ended, init, segments }
}
// @end

const m = parseMaster(MASTER, MASTER_URL)
console.log(`variants ${m.variants.length}`)
for (const v of m.variants) console.log(`  ${v.bandwidth} ${v.resolution} ${v.codecs} ${v.uri}`)
console.log(`session key: ${attr(m.sessionKey, "METHOD")} ${attr(m.sessionKey, "URI")} ${attr(m.sessionKey, "KEYFORMAT") || "identity"}`)
const p = parseMedia(MEDIA, MEDIA_URL)
const total = p.segments.reduce((a, s) => a + s.duration, 0)
console.log(`media: target ${p.target} sequence ${p.sequence} ${p.ended ? "vod" : "live"} segments ${p.segments.length} total ${total.toFixed(3)}s`)
console.log(`init ${p.init}`)
for (const s of [p.segments[0], p.segments[p.segments.length - 1]]) console.log(`seg ${s.seq} ${s.duration.toFixed(3)} ${s.uri}`)
const live = parseMedia(LIVE, MEDIA_URL)
console.log(`live: sequence ${live.sequence} to ${live.segments[live.segments.length - 1].seq} ${live.ended ? "vod" : "live"}`)
for (const [name, text] of [["empty", ""], ["no tag", "#EXT-X-VERSION:7\nseg.m4s\n"], ["no bandwidth", '#EXTM3U\n#EXT-X-STREAM-INF:CODECS="avc1.42c01e,mp4a.40.2"\nv.m3u8\n']]) {
  try { parseMaster(text, MASTER_URL); console.log(`${name}: ok`) } catch (e) { console.log(`${name}: error ${(e as Error).message}`) }
}
