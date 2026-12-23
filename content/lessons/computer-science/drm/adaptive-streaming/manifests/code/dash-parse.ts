// Read a DASH manifest (MPD): a small XML reader, templates and timelines, and the content protection elements.
// Run with: node dash-parse.ts
const MPD = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<MPD xmlns=\"urn:mpeg:dash:schema:mpd:2011\" xmlns:cenc=\"urn:mpeg:cenc:2013\" profiles=\"urn:mpeg:dash:profile:isoff-live:2011\" type=\"static\" mediaPresentationDuration=\"PT48S\" minBufferTime=\"PT4S\">\n  <Period id=\"1\" start=\"PT0S\">\n    <AdaptationSet contentType=\"video\" mimeType=\"video/mp4\" segmentAlignment=\"true\" startWithSAP=\"1\">\n      <ContentProtection schemeIdUri=\"urn:mpeg:dash:mp4protection:2011\" value=\"cbcs\" cenc:default_KID=\"7c745cac-571c-f7d7-4128-e25c83c9a84e\"/>\n      <ContentProtection schemeIdUri=\"urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed\"/>\n      <ContentProtection schemeIdUri=\"urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95\"/>\n      <SegmentTemplate timescale=\"1000\" duration=\"6000\" initialization=\"$RepresentationID$/init.mp4\" media=\"$RepresentationID$/seg_$Number$.m4s\"/>\n      <Representation id=\"v240\" bandwidth=\"400000\" width=\"426\" height=\"240\" codecs=\"avc1.42c01e\"/>\n      <Representation id=\"v360\" bandwidth=\"800000\" width=\"640\" height=\"360\" codecs=\"avc1.4d401e\"/>\n      <Representation id=\"v720\" bandwidth=\"2800000\" width=\"1280\" height=\"720\" codecs=\"avc1.64001f\"/>\n      <Representation id=\"v1080\" bandwidth=\"5000000\" width=\"1920\" height=\"1080\" codecs=\"avc1.640028\"/>\n    </AdaptationSet>\n    <AdaptationSet contentType=\"audio\" mimeType=\"audio/mp4\" lang=\"en\">\n      <ContentProtection schemeIdUri=\"urn:mpeg:dash:mp4protection:2011\" value=\"cbcs\" cenc:default_KID=\"7c745cac-571c-f7d7-4128-e25c83c9a84e\"/>\n      <ContentProtection schemeIdUri=\"urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed\"/>\n      <ContentProtection schemeIdUri=\"urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95\"/>\n      <SegmentTemplate timescale=\"48000\" initialization=\"$RepresentationID$/init.mp4\" media=\"$RepresentationID$/t$Time$.m4s\">\n        <SegmentTimeline>\n          <S t=\"0\" d=\"288000\" r=\"7\"/>\n        </SegmentTimeline>\n      </SegmentTemplate>\n      <Representation id=\"a1\" bandwidth=\"128000\" codecs=\"mp4a.40.2\" audioSamplingRate=\"48000\"/>\n    </AdaptationSet>\n  </Period>\n</MPD>\n"
const MPD_URL = "https://cdn.example.com/lighthouse/dash/manifest.mpd"

// @step xml
type Node = { name: string; raw: string; parent: number }

// Every element in document order, with the text of its attributes and the index of its parent.
function parseXml(text: string): Node[] {
  const nodes: Node[] = []
  const stack: number[] = []
  let i = 0
  while (true) {
    const lt = text.indexOf("<", i)
    if (lt < 0) break
    if (text.startsWith("<!--", lt)) { const end = text.indexOf("-->", lt); if (end < 0) break; i = end + 3; continue }
    if (text[lt + 1] === "?") { const end = text.indexOf("?>", lt); if (end < 0) break; i = end + 2; continue }
    const gt = text.indexOf(">", lt)
    if (gt < 0) throw new Error("unfinished tag")
    i = gt + 1
    if (text[lt + 1] === "/") { stack.pop(); continue }
    const selfClosing = text[gt - 1] === "/"
    const inner = text.slice(lt + 1, selfClosing ? gt - 1 : gt)
    const space = inner.search(/\s/)
    nodes.push({ name: space < 0 ? inner : inner.slice(0, space), raw: space < 0 ? "" : inner.slice(space), parent: stack.length ? stack[stack.length - 1] : -1 }) // @note A node remembers its parent, so "the children of this AdaptationSet" is a filter. Text, entities and namespaces are not handled: this is a small reader, not an XML parser.
    if (!selfClosing) stack.push(nodes.length - 1)
  }
  return nodes
}

// The value of name="..." inside a tag's attribute text. The name must follow a space, so d does not match id.
function xattr(raw: string, name: string): string {
  const at = raw.indexOf(` ${name}="`)
  if (at < 0) return ""
  const start = at + name.length + 3
  const end = raw.indexOf('"', start)
  return end < 0 ? "" : raw.slice(start, end)
}
// @end

// @step fill
// "PT1H2M3.5S" is 3723.5 seconds. Only hours, minutes and seconds are read.
function isoSeconds(s: string): number {
  if (!s.startsWith("PT")) return 0
  let total = 0, num = ""
  for (const c of s.slice(2)) {
    if ((c >= "0" && c <= "9") || c === ".") num += c
    else { total += Number(num) * (c === "H" ? 3600 : c === "M" ? 60 : 1); num = "" }
  }
  return total
}

function fillTemplate(t: string, id: string, number: number, time: number): string {
  return t.split("$RepresentationID$").join(id).split("$Number$").join(String(number)).split("$Time$").join(String(time)) // @note The three names a player swaps for real values. A real parser also handles widths such as $Number%05d$.
}

// SegmentTimeline entries [t, d, r]: t is where the entry starts (null means right after the one before), d is the length, r is how many times it repeats after the first.
function timelineTimes(entries: [number | null, number, number][]): number[] {
  const times: number[] = []
  let next = 0
  for (const [t, d, r] of entries) {
    let at = t === null ? next : t
    for (let k = 0; k <= r; k++) { times.push(at); at += d } // @note r="7" means eight segments, not seven: the first plus seven repeats.
    next = at
  }
  return times
}
// @end

// @step mpd
function resolve(base: string, ref: string): string { return new URL(ref, base).href } // @note The built-in URL class does what the HLS listing did by hand.

function parseMpd(text: string, base: string) {
  const nodes = parseXml(text)
  const kids = (parent: number, name: string) => nodes.map((n, i) => ({ n, i })).filter((x) => x.n.parent === parent && x.n.name === name)
  const root = nodes.findIndex((n) => n.name === "MPD")
  if (root < 0) throw new Error("not a manifest: no MPD element")
  const period = kids(root, "Period")[0]
  if (!period) throw new Error("not a manifest: no Period element")
  const duration = isoSeconds(xattr(nodes[root].raw, "mediaPresentationDuration"))
  const sets = kids(period.i, "AdaptationSet").map((as) => {
    const protection = kids(as.i, "ContentProtection").map(({ n }) => ({ scheme: xattr(n.raw, "schemeIdUri"), value: xattr(n.raw, "value"), kid: xattr(n.raw, "cenc:default_KID").split("-").join("") }))
    const reps = kids(as.i, "Representation").map((r) => {
      const tpl = kids(r.i, "SegmentTemplate")[0] ?? kids(as.i, "SegmentTemplate")[0] // @note A template may sit on the Representation or be shared by the whole AdaptationSet. The nearest one wins.
      const id = xattr(r.n.raw, "id")
      const size = xattr(r.n.raw, "width") ? `${xattr(r.n.raw, "width")}x${xattr(r.n.raw, "height")}` : "-"
      let init = "", urls: string[] = []
      if (tpl) {
        const timescale = Number(xattr(tpl.n.raw, "timescale") || 1)
        const startNumber = Number(xattr(tpl.n.raw, "startNumber") || 1)
        const timeline = kids(tpl.i, "SegmentTimeline")[0]
        let times: number[]
        if (timeline) times = timelineTimes(kids(timeline.i, "S").map(({ n }): [number | null, number, number] => [xattr(n.raw, "t") ? Number(xattr(n.raw, "t")) : null, Number(xattr(n.raw, "d")), Number(xattr(n.raw, "r") || 0)]))
        else { const d = Number(xattr(tpl.n.raw, "duration")); times = Array.from({ length: Math.ceil((duration * timescale) / d) }, (_, k) => k * d) } // @note With no timeline, every segment lasts exactly duration, so the count is the film length divided by it, rounded up.
        init = resolve(base, fillTemplate(xattr(tpl.n.raw, "initialization"), id, 0, 0))
        urls = times.map((t, k) => resolve(base, fillTemplate(xattr(tpl.n.raw, "media"), id, startNumber + k, t)))
      }
      return { id, bandwidth: Number(xattr(r.n.raw, "bandwidth")), size, init, urls }
    })
    return { type: xattr(as.n.raw, "contentType"), mime: xattr(as.n.raw, "mimeType"), protection, reps }
  })
  return { kind: xattr(nodes[root].raw, "type"), duration, sets }
}
// @end

const mpd = parseMpd(MPD, MPD_URL)
console.log(`mpd ${mpd.kind} ${mpd.duration.toFixed(3)}s`)
for (const s of mpd.sets) {
  console.log(`set ${s.type} ${s.mime}`)
  for (const p of s.protection) {
    if (p.scheme === "urn:mpeg:dash:mp4protection:2011") console.log(`  protection scheme ${p.value} kid ${p.kid}`)
    else console.log(`  protection system ${p.scheme.slice(9)}`)
  }
  for (const r of s.reps) {
    console.log(`  rep ${r.id} ${r.bandwidth} ${r.size} segments ${r.urls.length}`)
    console.log(`    init ${r.init}`)
    console.log(`    first ${r.urls[0]}`)
    console.log(`    last ${r.urls[r.urls.length - 1]}`)
  }
}
for (const [name, text] of [["empty", ""], ["not xml", "hello"]]) {
  try { parseMpd(text, MPD_URL); console.log(`${name}: ok`) } catch (e) { console.log(`${name}: error ${(e as Error).message}`) }
}
