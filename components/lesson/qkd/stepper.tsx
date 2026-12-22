"use client"
// The from-scratch listing on the step player: coins, one measurement, one run, the check. The seed can be changed.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import type { CodeListing } from "@/lib/lesson-types"
import { LIMIT_PERMILLE, PHOTONS, SEED, decide, percent, permille, rng, coin, run } from "@/lib/qkd"
import { StepPlayer, type PlayerStep } from "../step-player"
import { PhotonTable } from "./parts"
import "./qkd.css"

const SAMPLE = 200
export function QkdStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [seed, setSeed] = useState(SEED)
  const steps: PlayerStep[] = useMemo(() => {
    const next = rng(seed)
    const first = Array.from({ length: 16 }, () => coin(next)).join(" ")
    const sum = (eve: number) => {
      const r = run(seed, PHOTONS, eve)
      const errs = r.aKey.slice(0, SAMPLE).filter((b, i) => b !== r.bKey[i]).length
      return { r, errs, verdict: decide(errs, SAMPLE, LIMIT_PERMILLE) }
    }
    const clean = sum(0)
    const spy = sum(100)
    return [
      { title: "Make the coins", region: "rng", figure: <div className="qkd-stp"><p className="u-cap">first 16 coins for seed {seed}</p><p className="mono">{first}</p></div>, text: <p>One 32-bit number is scrambled by three shift-and-XOR moves, and its top bit is the coin. A simulation needs repeatable coins, so the same seed always gives the same photons. A real key needs a real random source.</p> },
      { title: "Measure one photon", region: "measure", figure: <div className="qkd-stp"><p>same basis: the photon&apos;s own bit</p><p>other basis: the coin flip</p></div>, text: <p>This one function is the whole of the quantum rule in the simulation. Everything else is bookkeeping.</p> },
      { title: "Send the photons, with or without Eve", region: "run", figure: <PhotonTable seed={seed} rows={6} cols={["alice", "bob", "kept"]} eve={false} caption={`First 6 photons, seed ${seed}, no Eve`} />, text: <p>Each photon uses six coins: Alice&apos;s bit and basis, Eve&apos;s basis, Bob&apos;s basis, and the two flips. Alice and Bob keep the rows with the same basis. Here {clean.r.kept} of {PHOTONS} photons were kept.</p> },
      { title: "Compare a sample, then decide", region: "check", figure: <div className="qkd-stp"><p>no Eve: {clean.errs} wrong in the first {SAMPLE} kept bits, {percent(permille(clean.errs, SAMPLE))}, <strong>{clean.verdict}</strong></p><p>Eve on every photon: {spy.errs} wrong in {SAMPLE}, {percent(permille(spy.errs, SAMPLE))}, <strong>{spy.verdict}</strong></p></div>, text: <p>The sample bits are spoken aloud, so they are dropped. The rest of the kept bits are the raw key. An error rate above {percent(LIMIT_PERMILLE)} means someone was listening.</p> },
    ]
  }, [seed])
  return (
    <StepPlayer label="BB84 simulation" listings={listings} steps={steps} checkedLabel="The listing was compiled and run in all five languages and prints the same lines; the figure is computed with the same rules from the lesson's own code, and with seed 20261240 matches that output."
      header={
        <div className="qkd-ctl">
          <div className="u-field"><label htmlFor={`${uid}-s`}>Seed (a whole number)</label><input id={`${uid}-s`} inputMode="numeric" value={seed} onChange={(e) => { const v = Number(e.target.value.replace(/\D/g, "").slice(0, 9)); setSeed(v || 1) }} /></div>
          <button type="button" className="u-btn-quiet" onClick={() => setSeed(SEED)}><ArrowCounterClockwise width="16" height="16" aria-hidden /> Reset seed</button>
        </div>
      } />
  )
}
