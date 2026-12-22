"use client"
// Level 4 lab: slide a guessed word along a ciphertext. With the Enigma rule (a letter never becomes itself) offsets are ruled out.
// The toggle switches the rule off, as for a machine whose letters could map to themselves.
import { useId, useState } from "react"
import { PLUGGED, encrypt, win } from "@/lib/enigma"
import "./enigma.css"

const PLAIN = "NOTHINGTOREPORTWETTERBERICHTFROMTHEFLEETTODAY"
export const CRIB = "WETTERBERICHT"
export const CIPHER = encrypt(PLAIN, { ...PLUGGED, pos: win("QEV") })
const TRUE_AT = PLAIN.indexOf(CRIB)

export function CribLab() {
  const uid = useId()
  const [crib, setCrib] = useState(CRIB)
  const [rule, setRule] = useState(true)
  const clean = crib.toUpperCase().replace(/[^A-Z]/g, "")
  const offsets = clean ? Array.from({ length: Math.max(0, CIPHER.length - clean.length + 1) }, (_, i) => i) : []
  const rows = offsets.map((at) => {
    const hits = [...clean].flatMap((ch, i) => (ch === CIPHER[at + i] ? [i] : []))
    return { at, hits, possible: !rule || hits.length === 0 }
  })
  const left = rows.filter((r) => r.possible).length
  return (
    <section className="en-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Slide a crib along a ciphertext</p>
      <div className="en-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-c`}>Guessed word (the crib)</label>
          <input id={`${uid}-c`} className="mono" value={crib} maxLength={20} onChange={(e) => setCrib(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} spellCheck={false} autoComplete="off" />
        </div>
        <label className="u-toggle"><input type="checkbox" checked={rule} onChange={(e) => setRule(e.target.checked)} /> Rule on: a letter never becomes itself</label>
      </div>
      <p className="u-verdict en-res" role="status">
        {clean ? `${left} of ${rows.length} offsets are still possible${rule ? "" : " (the rule is off, so none is ruled out)"}.` : "Type a guessed word."}
        {clean && rule && rows[TRUE_AT]?.possible ? ` The offset where ${CRIB} really sits, ${TRUE_AT}, is never ruled out.` : ""}
      </p>
      <div className="en-scroll en-tall">
        <table className="en-tbl">
          <caption>Each row puts the crib under the ciphertext at one offset. A bold underlined letter equals the ciphertext letter above it.</caption>
          <thead><tr><th scope="col">Offset</th><th scope="col">Crib placed under the ciphertext</th><th scope="col">Verdict</th></tr></thead>
          <tbody>
            <tr><td className="num">text</td><td className="mono en-al">{CIPHER}</td><td>the ciphertext</td></tr>
            {rows.map((r) => (
              <tr key={r.at} className={r.possible ? "" : "is-out"}>
                <td className="num">{r.at}</td>
                <td className="mono en-al"><span className="en-pad" style={{ width: `${r.at}ch` }} />{[...clean].map((ch, i) => (r.hits.includes(i) ? <b key={i} className="en-clash">{ch}</b> : ch))}</td>
                <td>{r.possible ? (r.hits.length ? "possible (rule off)" : "possible") : `ruled out: ${r.hits.length} clash${r.hits.length > 1 ? "es" : ""}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="u-cap">The ciphertext has {CIPHER.length} letters. {CRIB} is the crib that fits the true message, found at offset {TRUE_AT}.</p>
    </section>
  )
}
