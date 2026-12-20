"use client"
// Computed tables: the SHA-3 family, the padding of any message length, and the same input under three domain bytes.
import { useId, useMemo, useState } from "react"
import { FAMILY, KECCAK_SUFFIX, SHAKE_SUFFIX, SHA3_SUFFIX, fromText, keccak256, pad, sha3_256, shake256, toHex } from "@/lib/sha3"
import "./sha3.css"

const h2 = (n: number) => "0x" + n.toString(16).padStart(2, "0")

export function FamilyTable() {
  return (
    <div className="s3-table-wrap">
      <table className="s3-tbl">
        <caption className="u-cap" style={{ textAlign: "left", paddingBottom: "0.4rem" }}>Sizes in bits. The state is always 1,600: rate + capacity.</caption>
        <thead><tr><th scope="col">Function</th><th scope="col">Rate r</th><th scope="col">Capacity c</th><th scope="col">Output</th><th scope="col">Domain byte</th><th scope="col">Collision strength</th><th scope="col">Preimage strength</th></tr></thead>
        <tbody>
          {FAMILY.map((f) => (
            <tr key={f.name}><th scope="row">{f.name}</th><td>{f.rate}</td><td>{f.capacity}</td><td>{f.out || "any length d"}</td><td className="mono">{h2(f.suffix)}</td><td>{f.out ? f.collision : `min(d/2, ${f.collision})`}</td><td>{f.out ? f.preimage : `≥ min(d, ${f.preimage})`}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const FUNCS = [...FAMILY.map((f) => ({ name: f.name, rate: f.rate / 8, suffix: f.suffix })), { name: "Keccak-256", rate: 136, suffix: KECCAK_SUFFIX }]

export function PadFigure() {
  const uid = useId()
  const [len, setLen] = useState(3)
  const [fi, setFi] = useState(1)
  const f = FUNCS[fi]
  const n = Math.max(0, Math.min(2000, Math.floor(len) || 0))
  const r = useMemo(() => {
    const p = pad(new Array<number>(n).fill(65), f.rate, f.suffix)
    const q = p.length - n, last = p.slice(p.length - f.rate)
    return { q, blocks: p.length / f.rate, last, shared: q === 1, zeros: Math.max(0, q - 2), inLast: n % f.rate }
  }, [n, f])
  return (
    <figure className="s3-pad u-panel" aria-label="Padding for any message length">
      <div className="s3-pad-in">
        <div className="u-field"><label htmlFor={`${uid}-n`}>Message length in bytes (0 to 2000)</label><input id={`${uid}-n`} type="number" min={0} max={2000} value={len} onChange={(e) => setLen(Number(e.target.value))} /></div>
        <div className="u-field"><label htmlFor={`${uid}-f`}>Function</label><select id={`${uid}-f`} value={fi} onChange={(e) => setFi(Number(e.target.value))}>{FUNCS.map((x, i) => <option key={x.name} value={i}>{x.name} (block {x.rate} bytes, domain byte {h2(x.suffix)})</option>)}</select></div>
      </div>
      <div role="status" className="s3-fig">
        <p className="u-why">{n} bytes with blocks of {f.rate} bytes: the padding adds <b>{r.q}</b> byte{r.q === 1 ? "" : "s"}, so the padded message has <b>{r.blocks}</b> block{r.blocks === 1 ? "" : "s"}.{n > 0 && r.inLast === 0 ? " The message filled its last block exactly, so a whole extra block of padding was needed." : ""}</p>
        <div className="s3-bytes" aria-label="The last block, as bytes">
          {r.inLast > 0 && <span className="s3-by is-msg">{r.inLast} message byte{r.inLast === 1 ? "" : "s"}</span>}
          {r.shared ? <span className="s3-by is-mark">{h2(f.suffix | 0x80)} = {h2(f.suffix)} and 0x80 in one byte</span> : <><span className="s3-by is-mark">{h2(f.suffix)}</span><span className="s3-by is-dots">{r.zeros} zero byte{r.zeros === 1 ? "" : "s"}</span><span className="s3-by is-mark">0x80</span></>}
        </div>
        <p className="u-cap">The last block really ends: <span className="mono">{r.last.slice(-4).map((b) => b.toString(16).padStart(2, "0")).join(" ")}</span></p>
      </div>
    </figure>
  )
}

export function DomainTable() {
  const uid = useId()
  const [text, setText] = useState("abc")
  const rows = useMemo(() => {
    const m = fromText(text)
    return [
      { name: "SHA3-256", byte: SHA3_SUFFIX, d: toHex(sha3_256(m)) },
      { name: "SHAKE256, 32 bytes out", byte: SHAKE_SUFFIX, d: toHex(shake256(m, 32)) },
      { name: "Keccak-256 (Ethereum)", byte: KECCAK_SUFFIX, d: toHex(keccak256(m)) },
    ]
  }, [text])
  return (
    <figure className="s3-fig u-panel" aria-label="The same input under three domain bytes">
      <div className="u-field"><label htmlFor={`${uid}-t`}>Input text</label><input id={`${uid}-t`} value={text} maxLength={200} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false} /></div>
      <div className="s3-table-wrap" role="status">
        <table className="s3-tbl is-dom">
          <thead><tr><th scope="col">Function</th><th scope="col">Domain byte</th><th scope="col">Digest</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.name}><th scope="row">{r.name}</th><td className="mono">{h2(r.byte)}</td><td className="mono">{r.d}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="u-cap">All three use the same permutation, the same rate of 1088 bits and the same capacity of 512 bits. Only the first padding byte differs.</p>
    </figure>
  )
}
