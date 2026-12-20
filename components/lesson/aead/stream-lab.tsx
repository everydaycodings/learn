"use client"
// Chunked streams: each chunk sealed on its own (naive) or with its place in the nonce (stream). The reader cuts and reorders.
import { useId, useMemo, useState } from "react"
import { CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react"
import { fromText, streamOpen, streamSeal, text, type Chunk, type StreamKind } from "@/lib/aead"
import "./ae.css"

const PARTS = ["part 0: header", "part 1: payment", "part 2: payment", "part 3: end of file"].map(fromText)
type Cut = "none" | "drop-last" | "drop-first" | "swap" | "repeat"
const CUTS: Record<Cut, string> = { none: "Leave it alone", "drop-last": "Cut off the last chunk", "drop-first": "Remove the first chunk", swap: "Swap chunks 1 and 2", repeat: "Repeat chunk 1" }
const apply = (c: Cut, s: Chunk[]): Chunk[] => {
  if (c === "drop-last") return s.slice(0, -1)
  if (c === "drop-first") return s.slice(1)
  if (c === "swap") return [s[0], s[2], s[1], s[3]]
  if (c === "repeat") return [s[0], s[1], s[1], s[2], s[3]]
  return s
}

export function StreamLab() {
  const uid = useId()
  const [kind, setKind] = useState<StreamKind>("naive")
  const [cut, setCut] = useState<Cut>("drop-last")
  const r = useMemo(() => {
    const sealed = streamSeal(kind, PARTS)
    const got = apply(cut, sealed)
    return { got, out: streamOpen(kind, got) }
  }, [kind, cut])
  const accepted = r.out.error === null
  return (
    <section className="ae-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Cut and reorder a chunked file</p>
      <fieldset className="ae-ctl">
        <legend>How each chunk was sealed</legend>
        <div className="ae-pick">
          <button type="button" className="u-btn-quiet" aria-pressed={kind === "naive"} onClick={() => setKind("naive")}>Each chunk on its own</button>
          <button type="button" className="u-btn-quiet" aria-pressed={kind === "stream"} onClick={() => setKind("stream")}>Chunk number and last-chunk flag in the nonce</button>
        </div>
      </fieldset>
      <fieldset className="ae-ctl">
        <legend>What you do to the stream</legend>
        <div className="ae-pick">
          {(Object.keys(CUTS) as Cut[]).map((c) => <button key={c} type="button" className="u-btn-quiet" aria-pressed={cut === c} onClick={() => setCut(c)}>{CUTS[c]}</button>)}
        </div>
      </fieldset>
      <div className="ae-card" aria-live="polite">
        <h3>What the receiver releases</h3>
        <div className="ae-chunks">
          {r.out.released.map((c, i) => <div key={i} className="ae-chunk">{text(c)}</div>)}
          {r.out.error && <div className="ae-chunk is-gone">{r.out.error}</div>}
        </div>
        <p className="ae-verdict is-ok">
          {accepted ? (cut === "none" ? <CheckCircle size={20} weight="fill" aria-hidden /> : <WarningCircle size={20} weight="fill" aria-hidden />) : <XCircle size={20} weight="fill" aria-hidden />}
          <span>{accepted ? (cut === "none" ? "Whole file accepted." : "Accepted. Every chunk is genuine, and the receiver cannot tell the file was altered.") : `Stopped: ${r.out.error}.`}</span>
        </p>
        {!accepted && r.out.released.length > 0 && <p className="u-verdict">The chunks before it were already released. Decide whether your code may use them, or wait for the whole file.</p>}
      </div>
    </section>
  )
}
