"use client"
// Level 4 labs: break a senc box and read the refusal, and try the counter mistake on any of the three samples.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { CLEAR, ENCRYPTED, ENTRIES, FAULTS, KEY, cencSample, cencSampleRestart, protectedRanges, text, toHex, tryRead } from "@/lib/cencbox"
import { CellLegend, SampleCells } from "./parts"
import "./cencbox.css"

export function SencLab() {
  const uid = useId()
  const [id, setId] = useState("sizes")
  const f = FAULTS.find((x) => x.id === id)!
  const r = tryRead(f)
  const ok = r === "ok"
  return (
    <section className="cx-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Break a senc box</p>
      <div className="u-field">
        <label htmlFor={`${uid}-f`}>What is wrong with the senc box?</label>
        <select id={`${uid}-f`} value={id} onChange={(e) => setId(e.target.value)}>{FAULTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
      </div>
      <div className="cx-stp">
        <p><span className="cx-stp-l">tenc says</span><span className="mono">IV size {f.ivSize}</span></p>
        <p><span className="cx-stp-l">the track has</span><span className="mono">{f.sizes.length} samples of {f.sizes.join(", ")} bytes</span></p>
        <p><span className="cx-stp-l">senc bytes</span><span className="mono">{toHex(f.senc)}</span></p>
      </div>
      <p className="cx-res" role="status">
        {ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span><b>{ok ? "Accepted." : "Refused."}</b> {ok ? "Every entry fits its sample, and the box ends where the last entry ends." : r}</span>
      </p>
      <p className="u-cap">A reader that skipped these checks would decrypt the wrong bytes, or read past the box, and nothing in AES-CTR would tell it so.</p>
    </section>
  )
}

export function CounterLab() {
  const uid = useId()
  const [i, setI] = useState(0)
  const [restart, setRestart] = useState(true)
  const e = ENTRIES[i]
  const out = restart ? cencSampleRestart(ENCRYPTED[i], KEY, e) : cencSample(ENCRYPTED[i], KEY, e)
  const ranges = protectedRanges(out.length, e.subsamples)
  const right = ranges.map(([s, t]) => toHex(out.slice(s, t)) === toHex(CLEAR[i].bytes.slice(s, t)))
  return (
    <section className="cx-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Continue or restart the counter</p>
      <div className="u-field">
        <label htmlFor={`${uid}-s`}>Sample</label>
        <select id={`${uid}-s`} value={i} onChange={(ev) => setI(+ev.target.value)}>{ENTRIES.map((_, k) => <option key={k} value={k}>Sample {k}, {CLEAR[k].bytes.length} bytes</option>)}</select>
      </div>
      <label className="u-toggle"><input type="checkbox" checked={restart} onChange={(ev) => setRestart(ev.target.checked)} /> Restart the counter in every subsample</label>
      <SampleCells bytes={out} subsamples={e.subsamples} state="open" label={`Sample ${i} after decrypting${restart ? " with a restarted counter" : ""}`} />
      <CellLegend state="open" />
      <ul className="cx-nals" aria-label="Each protected range, decrypted">
        {ranges.map(([s, t], k) => (
          <li key={k}><span className="u-cap">range {k} ({t - s} bytes):</span><span className="mono">{right[k] ? text(out.slice(s, t)) : toHex(out.slice(s, t))}</span></li>
        ))}
      </ul>
      <p className="cx-res" role="status">
        {right.every(Boolean) ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span>
          {right.every(Boolean)
            ? "Every range decrypts to text: the counter continued across the subsamples."
            : `${right.filter((x) => !x).length} of ${right.length} ranges are noise. The first range always works, because it starts at block 0 either way.`}
        </span>
      </p>
    </section>
  )
}
