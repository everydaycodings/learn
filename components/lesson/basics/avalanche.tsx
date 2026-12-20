"use client"
// One flipped input bit, and how many of the 256 hash bits change.
import { useId, useMemo, useState } from "react"
import { flipBit, fromText, sha256, toHex } from "@/lib/basics"
import "./basics.css"

const shown = (b: number[]) => Array.from(b, (x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : "\u00b7")).join("")

export function HashAvalanche() {
  const uid = useId()
  const [text, setText] = useState("Hi Bob")
  const [bit, setBit] = useState(7)
  const data = useMemo(() => fromText(text.slice(0, 8)), [text])
  const last = Math.max(0, data.length * 8 - 1)
  const at = Math.min(bit, last)
  const r = useMemo(() => {
    if (!data.length) return null
    const a = sha256(data), b = sha256(flipBit(data, at))
    const diff = a.flatMap((x, i) => Array.from({ length: 8 }, (_, k) => ((x ^ b[i]) >> (7 - k)) & 1))
    return { a: toHex(a), b: toHex(b), diff, n: diff.reduce((s, v) => s + v, 0), after: flipBit(data, at) }
  }, [data, at])
  return (
    <figure className="bsc-fig u-panel">
      <div className="bsc-ctl">
        <div className="u-field bsc-msg">
          <label htmlFor={`${uid}-t`}>Message (up to 8 characters)</label>
          <input id={`${uid}-t`} value={text} maxLength={8} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="u-field bsc-msg">
          <label htmlFor={`${uid}-b`}>Bit to flip: {at} (0 is the first bit of the first byte)</label>
          <input id={`${uid}-b`} className="u-range" type="range" min={0} max={last} value={at} onChange={(e) => setBit(+e.target.value)} aria-valuetext={`bit ${at} of ${last + 1}`} />
        </div>
      </div>
      {r ? (
        <>
          <p className="u-cap">Message before: <span className="bsc-mono">{shown(data)}</span>. After flipping bit {at}: <span className="bsc-mono">{shown(r.after)}</span>. Dots stand for bytes that are not printable characters.</p>
          <div className="u-stats" role="status">
            <p><b>{r.n}</b><span>of the 256 hash bits changed</span></p>
            <p><b>128</b><span>is half of 256, the number a fair coin flip would give</span></p>
            <p><b>{256 - r.n}</b><span>stayed the same</span></p>
          </div>
          <div className="bsc-bitgrid" role="img" aria-label={`${r.n} of 256 hash bits changed`}>
            {r.diff.map((d, i) => <i key={i} className={d ? "is-diff" : ""} />)}
          </div>
          <p className="u-cap">Each square is one bit of the hash. Filled squares are bits that changed.</p>
          <div className="bsc-hashes">
            <p>Hash before<span className="bsc-val">{r.a}</span></p>
            <p>Hash after<span className="bsc-val">{r.b}</span></p>
          </div>
        </>
      ) : <p className="u-cap">Type a message to start.</p>}
    </figure>
  )
}
