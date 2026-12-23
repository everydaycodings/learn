"use client"
// Break-it lab: feed the same playlists to a careful reader and to a first-attempt reader and see where they disagree.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { MASTER, MASTER_URL, parseMaster, parseMasterNaive, type Master } from "@/lib/manifest"
import "./mn.css"

const ONE = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2"\nv360/index.m3u8\n'
const PRESETS = [
  { id: "good", name: "The Lighthouse master playlist", text: MASTER },
  { id: "comma", name: "One rendition, a comma inside CODECS", text: ONE },
  { id: "crlf", name: "The same, with Windows line ends", text: ONE.replace(/\n/g, "\r\n") },
  { id: "page", name: "A web page (an error page from a proxy)", text: "<html><body>502 Bad Gateway</body></html>\n" },
  { id: "empty", name: "An empty file", text: "" },
  { id: "nobw", name: "A rendition without BANDWIDTH", text: '#EXTM3U\n#EXT-X-STREAM-INF:RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2"\nv360/index.m3u8\n' },
]
const show = (s: string) => JSON.stringify(s)

function run(parser: (t: string, b: string) => Master, text: string): { lines: string[]; error: string } {
  try {
    const m = parser(text, MASTER_URL)
    return { lines: m.variants.map((v) => `${v.bandwidth} bit/s, ${v.resolution || "no size"}, codecs ${show(v.codecs)}, address ${show(v.uri.replace("https://cdn.example.com/lighthouse/hls/", ""))}`), error: "" }
  } catch (e) { return { lines: [], error: (e as Error).message } }
}

export function PlaylistLab() {
  const uid = useId()
  const [preset, setPreset] = useState("comma")
  const [text, setText] = useState(PRESETS[1].text)
  const [careful, setCareful] = useState(false)
  const pick = (id: string) => { setPreset(id); setText(PRESETS.find((p) => p.id === id)!.text) }
  const mine = run(careful ? parseMaster : parseMasterNaive, text)
  const good = run(parseMaster, text)
  const same = mine.error === good.error && mine.lines.join("|") === good.lines.join("|")
  const verdict = careful
    ? mine.error ? `Refused with a reason: ${mine.error}.` : `Accepted ${mine.lines.length} ${mine.lines.length === 1 ? "rendition" : "renditions"}, each field read as written.`
    : same ? "This reader agrees with the careful one here." : good.error ? `Wrong: it accepted ${mine.lines.length} renditions without complaint, where the careful reader refuses: ${good.error}.` : "Wrong: the careful reader sees something different (compare codecs and addresses with the other setting)."
  return (
    <section className="mn-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Two readers of the same master playlist</p>
      <fieldset className="mn-opts">
        <legend>The file</legend>
        {PRESETS.map((p) => (
          <label key={p.id} className="u-toggle"><input type="radio" name={`${uid}-p`} checked={preset === p.id} onChange={() => pick(p.id)} /> {p.name}</label>
        ))}
      </fieldset>
      <div className="u-field">
        <label htmlFor={`${uid}-t`}>The text, as the reader gets it (you can edit it)</label>
        <textarea id={`${uid}-t`} className="mn-area mono" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
      </div>
      <label className="u-toggle"><input type="checkbox" checked={careful} onChange={(e) => setCareful(e.target.checked)} /> Careful reader: checks the first line, trims line ends, keeps quoted commas together, demands BANDWIDTH</label>
      <p className="u-cap">Windows line ends are shown in the results as \r.</p>
      <ul className="mn-out" aria-label="What the reader found">
        {mine.lines.map((l, i) => <li key={i} className="mono">{l}</li>)}
        {mine.lines.length === 0 && !mine.error && <li>No renditions found.</li>}
      </ul>
      <p className="u-verdict" role="status" style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
        {careful || same ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span>{verdict}</span>
      </p>
    </section>
  )
}
