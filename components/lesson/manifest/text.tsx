"use client"
// A playlist or manifest drawn line by line, with some lines labelled. Blue lines are data, amber lines carry DRM information; each has a text tag too.
import { LADDER, MASTER, MASTER_URL, MEDIA, MEDIA_URL, MPD, KEY_ID, liveText, resolve } from "@/lib/manifest"
import "./mn.css"

type Mark = [("hl" | "key" | "dim")?, string?]

export function Lines({ text, mark, label }: { text: string; mark: (line: string, prev: string) => Mark; label: string }) {
  const lines = text.replace(/\n$/, "").split("\n")
  return (
    <ul className="mn-lines" aria-label={label}>
      {lines.map((l, i) => {
        const [kind, tag] = mark(l, lines[i - 1] ?? "")
        return (
          <li key={i} className={kind ? `is-${kind}` : ""}>
            <span className="mn-no" aria-hidden>{i + 1}</span>
            <span className="mn-code mono">{l}{tag && <span className="mn-tag">{tag}</span>}</span>
          </li>
        )
      })}
    </ul>
  )
}

const masterMark = (l: string, prev: string): Mark =>
  l.startsWith("#EXT-X-STREAM-INF") ? ["hl", "one rendition"] : prev.startsWith("#EXT-X-STREAM-INF") ? ["hl", "its playlist"] : l.startsWith("#EXT-X-SESSION-KEY") ? ["key", "DRM"] : []

const mediaMark = (l: string): Mark =>
  l.startsWith("#EXT-X-KEY") ? ["key", "DRM"]
  : l.startsWith("#EXT-X-MAP") ? ["hl", "init segment"]
  : l.startsWith("#EXTINF") ? ["hl", "next segment lasts"]
  : l.startsWith("#EXT-X-TARGETDURATION") ? ["hl", "longest segment, whole seconds"]
  : l.startsWith("#EXT-X-MEDIA-SEQUENCE") ? ["hl", "number of the first segment"]
  : l === "#EXT-X-ENDLIST" ? ["hl", "no more to come"]
  : []

const mpdMark = (l: string): Mark =>
  l.includes("<ContentProtection") ? ["key", "DRM"]
  : l.includes("<Period") ? ["hl", "period"]
  : l.includes("<AdaptationSet") ? ["hl", "adaptation set"]
  : l.includes("<Representation") ? ["hl", "one rendition"]
  : l.includes("<SegmentTemplate") ? ["hl", "how to build addresses"]
  : l.includes("<S ") ? ["hl", "8 segments"]
  : []

export function LadderTable() {
  return (
    <div className="mn-scroll">
      <table className="mn-tbl">
        <caption>Lighthouse at four qualities (a segment is 6 seconds; 1 MB is 1,000,000 bytes)</caption>
        <thead><tr><th scope="col">Quality</th><th scope="col">Bits per second</th><th scope="col">One segment</th><th scope="col">One hour</th></tr></thead>
        <tbody>
          {LADDER.map((r) => (
            <tr key={r.id}><th scope="row">{r.name}</th><td className="num">{r.bandwidth.toLocaleString("en-US")}</td><td className="num">{((r.bandwidth * 6) / 8 / 1e6).toFixed(2)} MB</td><td className="num">{((r.bandwidth * 3600) / 8 / 1e9).toFixed(2)} GB</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const REFS = ["seg_0.m4s", "../v360/index.m3u8", "/lighthouse/dash/manifest.mpd", "https://other.example.com/x.m4s", `skd://${KEY_ID}`]
export function UrlTable() {
  return (
    <div className="mn-scroll">
      <table className="mn-tbl">
        <caption>The playlist is at <span className="mono">{MEDIA_URL}</span></caption>
        <thead><tr><th scope="col">Line in the playlist</th><th scope="col">Address the player asks for</th></tr></thead>
        <tbody>{REFS.map((r) => <tr key={r}><td className="mono">{r}</td><td className="mono">{resolve(MEDIA_URL, r)}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

export function DrmTable() {
  return (
    <div className="mn-scroll">
      <table className="mn-tbl">
        <caption>Where the protection is announced</caption>
        <thead><tr><th scope="col">Question</th><th scope="col">HLS</th><th scope="col">DASH</th></tr></thead>
        <tbody>
          <tr><th scope="row">Is it encrypted, and how?</th><td className="mono">EXT-X-KEY METHOD=SAMPLE-AES (or SAMPLE-AES-CTR)</td><td className="mono">ContentProtection urn:mpeg:dash:mp4protection:2011, value=cbcs (or cenc)</td></tr>
          <tr><th scope="row">Which key?</th><td className="mono">URI of EXT-X-KEY</td><td className="mono">cenc:default_KID</td></tr>
          <tr><th scope="row">Which DRM systems?</th><td className="mono">KEYFORMAT, one EXT-X-KEY per system</td><td className="mono">one ContentProtection per system, urn:uuid:system-id</td></tr>
          <tr><th scope="row">Told before the segments?</th><td className="mono">EXT-X-SESSION-KEY in the master</td><td>In the MPD, the first file a player reads</td></tr>
        </tbody>
      </table>
    </div>
  )
}

export function ManifestFigure({ show }: { show: string }) {
  if (show === "ladder") return <LadderTable />
  if (show === "master") return <figure className="mn-fig"><Lines text={MASTER} mark={masterMark} label={`Master playlist at ${MASTER_URL}`} /><figcaption className="u-cap">The master playlist, {MASTER_URL.replace("https://", "")}.</figcaption></figure>
  if (show === "media") return <figure className="mn-fig"><Lines text={MEDIA} mark={mediaMark} label={`Media playlist at ${MEDIA_URL}`} /><figcaption className="u-cap">The 720p media playlist, a finished film (on demand).</figcaption></figure>
  if (show === "live")
    return (
      <div className="mn-split">
        <figure className="mn-fig"><Lines text={liveText(1200)} mark={mediaMark} label="Live playlist now" /><figcaption className="u-cap">A live playlist now: segments 1200 to 1202, no end tag.</figcaption></figure>
        <figure className="mn-fig"><Lines text={liveText(1201)} mark={mediaMark} label="Live playlist six seconds later" /><figcaption className="u-cap">Six seconds later: 1200 has left, 1203 has arrived.</figcaption></figure>
      </div>
    )
  if (show === "mpd") return <figure className="mn-fig"><Lines text={MPD} mark={mpdMark} label="DASH manifest" /><figcaption className="u-cap">The DASH manifest, the whole of it.</figcaption></figure>
  if (show === "urls") return <UrlTable />
  return <DrmTable />
}
