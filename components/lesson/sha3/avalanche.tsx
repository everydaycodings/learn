"use client"
// Type two messages: both SHA3-256 digests as 256 squares, and which bits differ. Defaults to "abc" and a one-letter change.
import { useId, useMemo, useState } from "react"
import { bitDiff, fromText, sha3_256, toHex } from "@/lib/sha3"
import "./sha3.css"

const bits = (d: number[]) => d.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1))

function Grid({ bitsOf, other, label }: { bitsOf: number[]; other?: number[]; label: string }) {
  return (
    <div className="s3-dg" role="img" aria-label={label}>
      {bitsOf.map((v, i) => <i key={i} className={other ? (v !== other[i] ? "diff" : v ? "one" : "") : v ? "one" : ""} />)}
    </div>
  )
}

export function Sha3Avalanche() {
  const uid = useId()
  const [a, setA] = useState("abc")
  const [b, setB] = useState("abd")
  const r = useMemo(() => {
    const da = sha3_256(fromText(a)), db = sha3_256(fromText(b))
    return { da, db, ba: bits(da), bb: bits(db), n: bitDiff(da, db) }
  }, [a, b])
  return (
    <figure className="s3-av u-panel" aria-label="Two SHA3-256 digests side by side">
      <div className="s3-av-in">
        <div className="u-field"><label htmlFor={`${uid}-a`}>Message A</label><input id={`${uid}-a`} value={a} maxLength={200} onChange={(e) => setA(e.target.value)} autoComplete="off" spellCheck={false} /></div>
        <div className="u-field"><label htmlFor={`${uid}-b`}>Message B</label><input id={`${uid}-b`} value={b} maxLength={200} onChange={(e) => setB(e.target.value)} autoComplete="off" spellCheck={false} /></div>
      </div>
      <div className="s3-av-out">
        <div><span className="u-cap">SHA3-256 of A</span><Grid bitsOf={r.ba} label={`Digest of A as 256 squares: ${toHex(r.da)}`} /><p className="s3-hex mono">{toHex(r.da)}</p></div>
        <div><span className="u-cap">SHA3-256 of B, changed bits in blue</span><Grid bitsOf={r.bb} other={r.ba} label={`Digest of B as 256 squares, ${r.n} differ from A: ${toHex(r.db)}`} /><p className="s3-hex mono">{toHex(r.db)}</p></div>
      </div>
      <div className="u-stats" role="status"><p><b className="num">{r.n}</b><span>{a === b ? "of 256 bits differ: the messages are the same" : "of 256 bits differ"}</span></p></div>
      <p className="u-cap">A strong grey square is a 1, a faint one a 0, a blue one differs from A. About half should be blue whatever you change.</p>
    </figure>
  )
}
