"use client"
// One byte of the 32-byte test key, split over GF(256): the same running example as the listing, byte by byte.
import { useId, useMemo, useState } from "react"
import { TEST_KEY, combineBytes, splitBytes, testRandom, toHex } from "@/lib/shamir"
import { NAMES } from "./data"
import "./shm.css"

const SHARES = splitBytes(TEST_KEY, 3, 5, testRandom())
const COEFS = (() => { const r = testRandom(); return [r(32), r(32)] })() // the two random bytes per key byte, as the listing draws them
const GROUPS = [[0, 1, 2], [1, 3, 4], [0, 2, 4]]
const h = (n: number) => n.toString(16).padStart(2, "0")

export function ByteSplit() {
  const uid = useId()
  const [at, setAt] = useState(0)
  const [group, setGroup] = useState(0)
  const key = TEST_KEY[at]
  const back = useMemo(() => combineBytes(GROUPS[group].map((i) => SHARES[i])), [group])
  return (
    <section className="shm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>One byte of a key, split into five shares</p>
      <div className="shm-row">
        <div className="u-field">
          <label htmlFor={`${uid}-b`}>Byte of the key, 1 to 32</label>
          <input id={`${uid}-b`} type="number" min={1} max={32} step={1} inputMode="numeric" value={at + 1} onChange={(e) => setAt(Math.min(31, Math.max(0, Math.floor(+e.target.value || 1) - 1)))} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-g`}>Who rebuilds</label>
          <select id={`${uid}-g`} value={group} onChange={(e) => setGroup(+e.target.value)}>{GROUPS.map((g, i) => <option key={i} value={i}>{g.map((x) => NAMES[x]).join(", ")}</option>)}</select>
        </div>
      </div>
      <p className="shm-note">Key byte {at + 1} is <span className="mono">{h(key)}</span>. Its curve is <span className="mono">{h(key)} + {h(COEFS[0][at])}·x + {h(COEFS[1][at])}·x²</span>, with every product and sum done in GF(256). The two random bytes come from the labelled test generator, so these numbers match the listing.</p>
      <div className="shm-tbl-wrap">
        <table className="shm-tbl">
          <caption>Byte {at + 1} of each person&apos;s share</caption>
          <thead><tr><th scope="col">person</th><th scope="col">x</th><th scope="col">byte (hex)</th></tr></thead>
          <tbody>{SHARES.map((s, i) => <tr key={s.x}><th scope="row">{NAMES[i]}</th><td>{s.x}</td><td className="mono">{h(s.y[at])}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="u-verdict" role="status">{GROUPS[group].map((i) => NAMES[i]).join(", ")} rebuild byte {at + 1} as <span className="mono">{h(back[at])}</span>{back[at] === key ? ", the key byte." : ", which is wrong."} All 32 bytes: <span className="mono">{toHex(back).slice(0, 16)}…</span></p>
    </section>
  )
}
