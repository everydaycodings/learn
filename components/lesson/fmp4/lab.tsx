"use client"
// Level 4 break-it lab: damage the toy file, then watch the walker and the fragment reader refuse it, or be fooled.
import { useState } from "react"
import { DAMAGES, be32, flat, readMovie, readTree, toHex, toyFile, whyNot } from "@/lib/fmp4"
import "./fmp4.css"

const set32 = (at: number, v: number) => (d: Uint8Array) => { d.set(be32(v), at); return d }
const EXTRA: [string, (d: Uint8Array) => Uint8Array][] = [
  ["free box renamed zzzz (a type nobody knows)", (d) => { d.set([0x7a, 0x7a, 0x7a, 0x7a], 104); return d }],
  ["free size set to 1 (a 64-bit size follows)", set32(100, 1)],
  ["mdat size set to 0 (to the end of the file)", set32(216, 0)],
]
const ALL = [...DAMAGES, ...EXTRA]
const CUSTOM = ALL.length

export function BreakLab() {
  const [pick, setPick] = useState(1)
  const [typed, setTyped] = useState("20")
  const n = Number(typed)
  const valid = typed.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= 4294967295
  const change = pick === CUSTOM ? (valid ? set32(0, n) : (d: Uint8Array) => d) : ALL[pick][1]
  const before = toyFile()
  const after = change(toyFile())
  const t = readTree(after)
  const m = readMovie(after)
  const lines = flat(t.nodes)
  const why = whyNot(m)
  const samples = m.fragments.flatMap((f) => f.samples)
  const changed = Array.from(after.subarray(0, Math.min(after.length, before.length))).flatMap((b, i) => (b !== before[i] ? [i] : []))
  const hexB = toHex(before)
  const hexA = toHex(after)
  const shown = changed.length ? Array.from(new Set(changed.map((i) => Math.floor(i / 4) * 4))).slice(0, 2) : []
  const verdict = !why
    ? `Read as a whole: ${lines.length} boxes and ${samples.length} samples found, no complaint.${lines.some((l) => l.node.type === "moov") ? "" : " Yet the moov box is no longer in the tree."}`
    : `Refused: ${why}. ${lines.length} ${lines.length === 1 ? "box was" : "boxes were"} read before it stopped, ${samples.length} samples found.`

  return (
    <div className="fm-lab">
      <div className="fm-ctl">
        <div className="u-field">
          <label htmlFor="fm-damage">What to damage in the toy file</label>
          <select id="fm-damage" value={pick} onChange={(e) => setPick(Number(e.target.value))}>
            {ALL.map(([name], i) => <option key={name} value={i}>{name}</option>)}
            <option value={CUSTOM}>ftyp size: type your own number</option>
          </select>
        </div>
        {pick === CUSTOM && (
          <div className="u-field">
            <label htmlFor="fm-own">Size field of the first box (the real size is 20)</label>
            <input id="fm-own" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} aria-invalid={!valid} />
            {!valid && <p className="u-err">Type a whole number from 0 to 4294967295.</p>}
          </div>
        )}
      </div>
      <div className="u-panel" aria-live="polite">
        <p className="fm-h" style={{ marginBottom: "0.5rem" }}>The bytes that changed</p>
        {shown.length === 0 && <p className="u-cap">{after.length === before.length ? "Nothing changed." : `The file was cut short: it now has ${after.length} bytes instead of ${before.length}.`}</p>}
        {shown.map((s) => (
          <div key={s} style={{ marginBottom: "0.5rem" }}>
            <p className="u-cap">Bytes {s} to {s + 3}, before and after</p>
            <ul className="fm-diff" aria-label={`before ${hexB.slice(s * 2, s * 2 + 8)}, after ${hexA.slice(s * 2, s * 2 + 8)}`}>
              {Array.from({ length: 4 }, (_, k) => <li key={k} className={before[s + k] !== after[s + k] ? "is-changed" : ""}>{hexB.slice((s + k) * 2, (s + k) * 2 + 2)}</li>)}
              <li aria-hidden style={{ border: 0 }}>to</li>
              {Array.from({ length: 4 }, (_, k) => <li key={k + 4} className={before[s + k] !== after[s + k] ? "is-changed" : ""}>{hexA.slice((s + k) * 2, (s + k) * 2 + 2) || "--"}</li>)}
            </ul>
          </div>
        ))}
        <p className="fm-h" style={{ margin: "0.75rem 0 0.4rem" }}>What the reader saw</p>
        <pre className="fm-tree mono" aria-label="Boxes found">{lines.map(({ node, depth }) => `${"  ".repeat(depth)}${node.type} ${node.size} at ${node.start}`).join("\n") || "no boxes"}{t.error ? `\nstopped at byte ${t.errorAt}: ${t.error}` : ""}</pre>
        <p className="u-verdict" style={{ marginTop: "0.75rem" }}>{verdict}</p>
      </div>
    </div>
  )
}
