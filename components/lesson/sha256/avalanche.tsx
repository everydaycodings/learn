"use client"
// Type two messages: see both 256-bit digests and which bits differ. Defaults to the standard's "abc" and a one-letter change.
import { useId, useMemo, useState } from "react"
import { bitDiff, fromText, sha256, toHex } from "@/lib/sha256"
import "./sha256.css"
import "./avalanche.css"

const bits = (d: number[]) => d.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1))

function Grid({ bitsOf, other, label }: { bitsOf: number[]; other?: number[]; label: string }) {
  return (
    <div className="sh-dg" role="img" aria-label={label}>
      {bitsOf.map((v, i) => <i key={i} className={other ? (v !== other[i] ? "diff" : v ? "one" : "") : v ? "one" : ""} />)}
    </div>
  )
}

export function ShaAvalanche() {
  const uid = useId()
  const [a, setA] = useState("abc")
  const [b, setB] = useState("abd")
  const r = useMemo(() => {
    const da = sha256(fromText(a)), db = sha256(fromText(b))
    return { da, db, ba: bits(da), bb: bits(db), n: bitDiff(da, db) }
  }, [a, b])
  const same = a === b

  return (
    <figure className="sh-av u-panel">
      <div className="sh-av-in">
        <div className="u-field"><label htmlFor={`${uid}-a`}>Message A</label><input id={`${uid}-a`} value={a} maxLength={200} onChange={(e) => setA(e.target.value)} autoComplete="off" spellCheck={false} /></div>
        <div className="u-field"><label htmlFor={`${uid}-b`}>Message B</label><input id={`${uid}-b`} value={b} maxLength={200} onChange={(e) => setB(e.target.value)} autoComplete="off" spellCheck={false} /></div>
      </div>
      <div className="sh-av-out">
        <div><span className="u-cap">Digest of A</span><Grid bitsOf={r.ba} label={`Digest of A as 256 squares: ${toHex(r.da)}`} /><p className="sh-hex mono">{toHex(r.da)}</p></div>
        <div><span className="u-cap">Digest of B, changed bits in blue</span><Grid bitsOf={r.bb} other={r.ba} label={`Digest of B as 256 squares, ${r.n} differ from A: ${toHex(r.db)}`} /><p className="sh-hex mono">{toHex(r.db)}</p></div>
      </div>
      <div className="u-stats" role="status">
        <p><b className="num">{r.n}</b><span>{same ? "of 256 bits differ: the messages are the same" : "of 256 bits differ"}</span></p>
      </div>
      <p className="u-cap">Each square is one bit of the digest: a strong grey square is a 1, a faint one a 0, a blue one differs from A. About half should be blue whatever you change.</p>
    </figure>
  )
}
