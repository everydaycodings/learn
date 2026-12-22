"use client"
// Level 1 lab: send a photon, measure it in a basis, and optionally let Eve look first in the other basis. Coins come from the lesson's seeded generator.
import { useId, useMemo, useState } from "react"
import { SEED, coin, measure, rng, type Basis, type Bit } from "@/lib/qkd"
import { Pol, Sym } from "./parts"
import "./qkd.css"

// n-th pair of coins: one for Eve, one for Bob.
function coins(count: number): { e: Bit; b: Bit }[] {
  const next = rng(SEED + 7)
  return Array.from({ length: count }, () => ({ e: coin(next), b: coin(next) }))
}

export function MeasureLab() {
  const uid = useId()
  const [bit, setBit] = useState<Bit>(1)
  const [prep, setPrep] = useState<Basis>(0)
  const [meas, setMeas] = useState<Basis>(0)
  const [eve, setEve] = useState(false)
  const [n, setN] = useState(0)
  const [note, setNote] = useState("Nothing measured yet.")
  const reset = () => { setN(0); setNote("Counts cleared.") }
  const all = useMemo(() => coins(n), [n])
  const reads = all.map((c) => {
    let b = bit, basis = prep
    if (eve) { b = measure(b, basis, (1 - prep) as Basis, c.e); basis = (1 - prep) as Basis }
    return measure(b, basis, meas, c.b)
  })
  const ones = reads.filter((x) => x === 1).length
  const right = reads.filter((x) => x === bit).length
  const more = (k: number) => {
    const to = n + k
    const cs = coins(to)
    const last = cs[to - 1]
    let b = bit, basis = prep
    if (eve) { b = measure(b, basis, (1 - prep) as Basis, last.e); basis = (1 - prep) as Basis }
    const got = measure(b, basis, meas, last.b)
    setN(to)
    setNote(`Last photon read as ${got}. ${prep === meas && !eve ? "Same basis, so this is always the bit Alice sent." : prep === meas ? "Same basis as Alice, but Eve measured first in the other basis, so the photon was disturbed and the answer is a coin flip." : "Different basis from Alice, so the answer is a coin flip."}`)
  }
  const pick = (label: string, value: number, set: (v: number) => void, names: string[]) => (
    <fieldset className="qkd-ctl">
      <legend>{label}</legend>
      <div className="qkd-pick">
        {names.map((nm, v) => <button key={nm} type="button" className="u-choice" aria-pressed={value === v} onClick={() => { set(v); reset() }}>{nm}</button>)}
      </div>
    </fieldset>
  )
  return (
    <section className="qkd-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Measure a photon in the right or wrong basis</p>
      <div className="qkd-ctl">
        {pick("Alice sends bit", bit, (v) => setBit(v as Bit), ["0", "1"])}
        {pick("in basis", prep, (v) => setPrep(v as Basis), ["+", "×"])}
        {pick("Bob measures in basis", meas, (v) => setMeas(v as Basis), ["+", "×"])}
      </div>
      <label className="u-toggle"><input type="checkbox" checked={eve} onChange={(e) => { setEve(e.target.checked); reset() }} /> Eve measures first, in the other basis, and sends the photon on</label>
      <p className="qkd-photon"><Pol basis={prep} bit={bit} /> <span>Alice&apos;s photon: bit {bit} in the <Sym basis={prep} /> basis. Bob&apos;s detector is set to <Sym basis={meas} />.</span></p>
      <div className="qkd-btns">
        <button type="button" className="u-btn" onClick={() => more(1)}>Measure one photon</button>
        <button type="button" className="u-btn-quiet" onClick={() => more(20)}>Measure 20 more</button>
        <button type="button" className="u-btn-quiet" onClick={reset}>Clear counts</button>
      </div>
      <dl className="qkd-tally">
        <div><dt>Photons measured</dt><dd>{n}</dd></div>
        <div><dt>Read as 0 / as 1</dt><dd>{n - ones} / {ones}</dd></div>
        <div><dt>Same as Alice&apos;s bit</dt><dd>{right}</dd></div>
      </dl>
      <p className="u-why" role="status" aria-live="polite">{note}</p>
    </section>
  )
}
