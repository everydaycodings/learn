"use client"
// The two break-it labs: be the man in the middle, and brute-force the secret as the clock grows.
import { useId, useState } from "react"
import { EXAMPLE, discreteLog, mitm, primeBelow, publicValue, smallestGenerator } from "@/lib/dh"
import { Num } from "./parts"
import "./dh.css"

const fmt = (n: number) => n.toLocaleString("en-US")

/** Mallory swaps both public values for her own. Alice and Bob each agree a key with her, unless the values are signed. */
export function MitmLab() {
  const uid = useId()
  const { p, g, a, b } = EXAMPLE
  const [m, setM] = useState(9)
  const [signed, setSigned] = useState(false)
  const r = mitm(p, g, a, b, m)
  return (
    <section className="dh-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Try to break it: be the man in the middle</p>
      <div className="dh-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-m`}>Mallory&apos;s secret m: {m}</label>
          <input id={`${uid}-m`} className="u-range" type="range" min={2} max={p - 2} value={m} onChange={(e) => setM(+e.target.value)} />
        </div>
        <label className="u-toggle"><input type="checkbox" checked={signed} onChange={(e) => setSigned(e.target.checked)} /> Alice and Bob sign their public values</label>
      </div>
      <div className="dh-cols">
        <div className="dh-col">
          <h4>Alice thinks she talks to Bob</h4>
          <div className="dh-row"><span className="u-cap">She sent</span><Num label="A" value={r.A} /></div>
          <div className="dh-row"><span className="u-cap">She received, supposedly from Bob</span><Num label={signed ? "not signed by Bob" : "actually Mallory's"} value={r.M} /></div>
          <div className="dh-row"><span className="u-cap">Her key</span><Num label={`${r.M}^${a} mod ${p}`} value={signed ? "none" : r.aliceKey} tone="key" /></div>
        </div>
        <div className="dh-col">
          <h4>Bob thinks he talks to Alice</h4>
          <div className="dh-row"><span className="u-cap">He sent</span><Num label="B" value={r.B} /></div>
          <div className="dh-row"><span className="u-cap">He received, supposedly from Alice</span><Num label={signed ? "not signed by Alice" : "actually Mallory's"} value={r.M} /></div>
          <div className="dh-row"><span className="u-cap">His key</span><Num label={`${r.M}^${b} mod ${p}`} value={signed ? "none" : r.bobKey} tone="key" /></div>
        </div>
      </div>
      <div className="dh-eve">
        <span className="u-cap">Mallory</span>
        <div className="dh-nums">
          <Num label="her public value" value={r.M} />
          <Num label={`key with Alice: ${r.A}^${m} mod ${p}`} value={signed ? "none" : r.malloryWithAlice} tone="key" />
          <Num label={`key with Bob: ${r.B}^${m} mod ${p}`} value={signed ? "none" : r.malloryWithBob} tone="key" />
        </div>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {signed
          ? "Each side checks the signature on the value it receives. Mallory cannot sign as Alice or as Bob, so the swap is noticed and the connection stops. She can still block it, but she reads nothing."
          : r.aliceKey === r.bobKey
            ? `Both keys are ${r.aliceKey}, so this choice of m happens to leave Alice and Bob agreeing, and Mallory knows it too.`
            : `Alice's key is ${r.aliceKey} and Bob's is ${r.bobKey}. They differ, yet each thinks it is shared with the other. Mallory holds both, so she can read a message from Alice, change it, and send it on to Bob.`}
      </p>
    </section>
  )
}

type Try = { bits: number; p: number; steps: number; ms: number; a: number }

/** Brute-force a secret on a clock of 2^bits, and watch the work double for each added bit. */
export function CrackLab() {
  const uid = useId()
  const [bits, setBits] = useState(16)
  const [tries, setTries] = useState<Try[]>([])
  const last = tries.find((t) => t.bits === bits)
  const prev = tries.filter((t) => t.bits < bits).at(-1)

  function run() {
    const p = primeBelow(2 ** bits), g = smallestGenerator(p)!
    const a = Math.floor(p / 2)
    const A = publicValue(g, a, p)
    const t0 = performance.now()
    const r = discreteLog(g, A, p)
    const ms = performance.now() - t0
    setTries((all) => [...all.filter((t) => t.bits !== bits), { bits, p, steps: r.steps, ms, a: r.x ?? 0 }].sort((x, y) => x.bits - y.bits))
  }
  const max = Math.max(1, ...tries.map((t) => t.steps))
  const ratio = last && prev ? last.steps / prev.steps : null
  return (
    <section className="dh-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Try to break it: find the secret by trying every power</p>
      <div className="dh-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-b`}>Size of the clock: {bits} bits</label>
          <input id={`${uid}-b`} className="u-range" type="range" min={8} max={26} value={bits} onChange={(e) => setBits(+e.target.value)} aria-valuetext={`${bits} bits`} />
        </div>
        <button type="button" className="u-btn" onClick={run}>Find the secret</button>
      </div>
      <p className="dh-eq">Alice&apos;s secret is hidden. Eve knows the clock (the largest prime below 2<sup>{bits}</sup>), the base and Alice&apos;s public value, and tries every power until one matches.</p>
      {last ? (
        <>
          <div className="u-stats dh-stats" role="group" aria-label="The result">
            <p><b className="num">{fmt(last.p)}</b><span>the clock, p</span></p>
            <p><b className="num">{fmt(last.steps)}</b><span>powers tried</span></p>
            <p><b className="num">{last.ms < 1 ? "under 1" : Math.round(last.ms)} ms</b><span>time on this device</span></p>
          </div>
          <p className="u-verdict" role="status" aria-live="polite">
            Eve found a = {fmt(last.a)} after {fmt(last.steps)} tries.{ratio ? ` That is ${ratio.toFixed(ratio >= 10 ? 0 : 1)} times the work of the ${prev!.bits}-bit clock you tried before.` : ""}
          </p>
        </>
      ) : <p className="u-verdict" role="status" aria-live="polite">Press Find the secret to try every power from 1 upward.</p>}
      {tries.length > 0 && (
        <ul className="dh-log" aria-label="Powers tried for each size">
          {tries.map((t) => <li key={t.bits}><span>{t.bits} bits</span><i aria-hidden style={{ width: `${Math.max(1, (Math.log10(t.steps + 1) / Math.log10(max + 1)) * 100)}%` }} /><span>{fmt(t.steps)}</span></li>)}
        </ul>
      )}
      <p className="u-cap">The bars use a log scale. Try 8 bits, then 12, then 16: each 4 more bits make the work about 16 times bigger, because every extra bit doubles the number of powers to try.</p>
    </section>
  )
}
