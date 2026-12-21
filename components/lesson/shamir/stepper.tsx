"use client"
// The from-scratch prime listing on the generic step player: evaluate a share, divide on the clock, split, rebuild, and the whole demo.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { COEFS, P, SECRET, combine, inverse, lagrangeRows, makeShares, subsets, weightFraction } from "@/lib/shamir"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { NAMES } from "./data"
import "./shm.css"

const GROUPS = [[1, 2, 3], [2, 4, 5], [1, 3, 5], [3, 4, 5]]
const whole = (s: string, max: number) => /^\d+$/.test(s) && +s <= max

export function ShamirStepper({ listings }: { listings: CodeListing[] }) {
  const [secret, setSecret] = useState(String(SECRET))
  const [a1, setA1] = useState(String(COEFS[0]))
  const [a2, setA2] = useState(String(COEFS[1]))
  const [group, setGroup] = useState(0)
  const ok = whole(secret, P - 1) && whole(a1, P - 1) && whole(a2, P - 1)
  const reset = () => { setSecret(String(SECRET)); setA1(String(COEFS[0])); setA2(String(COEFS[1])) }

  const steps: PlayerStep[] = useMemo(() => {
    const poly = ok ? [+secret, +a1, +a2] : [SECRET, ...COEFS]
    const shares = makeShares(poly, 5, P)
    const picks = GROUPS[group]
    const held = picks.map((x) => shares[x - 1])
    const rows = lagrangeRows(held, P)
    const back = combine(held, 3, P)
    const horner: { c: number; y: number }[] = []
    let y = 0
    for (const c of [...poly].reverse()) { y = (y * 4 + c) % P; horner.push({ c, y }) }
    const den = weightFraction(picks, 0).den
    const denMod = ((den % P) + P) % P
    const inv = inverse(denMod, P)
    const groups = subsets(shares, 3).map((g) => combine(g, 3, P))
    return [
      {
        title: "Work out one share: Horner's rule",
        region: "field",
        figure: (
          <div className="shm-stp">
            {horner.map((h, i) => <p key={i}><span className="mono">y = {i === 0 ? "0" : horner[i - 1].y} × 4 + {h.c} → {h.y}</span></p>)}
            <p className="u-verdict" role="status">Share 4 is ({4}, {horner[horner.length - 1].y}).</p>
          </div>
        ),
        text: <p>Start from the last coefficient. At each step, multiply what you have by x (here 4), add the next coefficient, and keep the remainder after dividing by {P}. That is the curve&apos;s height at x = 4, with no powers needed.</p>,
      },
      {
        title: "Divide on the clock: the inverse",
        region: "field",
        figure: (
          <div className="shm-stp">
            <p><span className="mono">{denMod} ^ {P - 2} mod {P} = {inv}</span></p>
            <p><span className="mono">{denMod} × {inv} = {denMod * inv} = {Math.floor((denMod * inv) / P)} × {P} + {(denMod * inv) % P}</span></p>
            <p className="u-verdict" role="status">{denMod} × {inv} leaves 1 on the clock, so {inv} undoes {den}.</p>
          </div>
        ),
        text: <p>There is no &quot;divide&quot; on a clock, but there is a number that undoes a multiplication: the inverse. On a clock of prime size {P}, raising a to the power {P - 2} gives it. Below, this is the bottom of the first weight of the group you picked ({den} on the clock is {denMod}).</p>,
      },
      {
        title: "Split: make the five shares",
        region: "split",
        figure: (
          <div className="shm-stp">
            <p><span className="mono">curve: {poly[0]} + {poly[1]}x + {poly[2]}x²</span></p>
            {shares.map((s) => <p key={s.x}><span className="mono">{NAMES[s.x - 1]}: ({s.x}, {s.y})</span></p>)}
          </div>
        ),
        text: <p>The secret goes in front of the two random numbers, and the curve is worked out at x = 1 to 5. x = 0 is never handed out, because that is the secret itself. The boxes above the stepper let you change the secret and the random numbers.</p>,
      },
      {
        title: "Rebuild: the weights",
        region: "combine",
        figure: (
          <div className="shm-stp">
            {rows.map((r, i) => { const f = weightFraction(picks, i); return <p key={r.x}><span className="mono">{NAMES[r.x - 1]} ({r.x}, {r.y}): weight {f.num}/{f.den < 0 ? `(${f.den})` : f.den} = {r.weight} on the clock</span></p> })}
          </div>
        ),
        text: <p>For each person, the top of the weight is every other x multiplied together. The bottom is how far each other x is from this one, multiplied together. The inverse turns &quot;divide by the bottom&quot; into a multiplication.</p>,
      },
      {
        title: "Rebuild: add up weight × y",
        region: "combine",
        figure: (
          <div className="shm-stp">
            {rows.map((r) => <p key={r.x}><span className="mono">{r.weight} × {r.y} = {r.term} (on the clock)</span></p>)}
            <p className="u-verdict" role="status">{rows.map((r) => r.term).join(" + ")} = {rows.reduce((a, r) => a + r.term, 0)}, and % {P} is {back}.</p>
          </div>
        ),
        text: <p>The sum is the curve&apos;s value at x = 0. Pick another group in the box above: the answer is the same, because every group of three pins down the same curve.</p>,
      },
      {
        title: "Try every group, then the bad cases",
        region: "demo",
        figure: (
          <div className="shm-stp">
            <p><span className="mono">all {groups.length} groups: {groups.filter((v) => v === poly[0]).length} of {groups.length} give {poly[0]}</span></p>
            <p><span className="mono">two shares, asked for 3: refused</span></p>
            <p><span className="mono">two shares, k = 2: {combine(shares.slice(0, 2), 2, P)}{combine(shares.slice(0, 2), 2, P) === poly[0] ? " (it happens to match)" : " (wrong, with no warning)"}</span></p>
            <p><span className="mono">empty, threshold 6 of 5, threshold 1, x = 0, duplicate x: all refused</span></p>
          </div>
        ),
        text: <p>The demo rebuilds from all ten groups of three, then asks for the answer with too few shares and with bad input. Refusing is the point: a function that returns a number for two shares returns a wrong number and says nothing.</p>,
      },
    ]
  }, [ok, secret, a1, a2, group])

  const bad = (v: string) => !whole(v, P - 1)
  const header = (
    <>
      <div className="u-field">
        <label htmlFor="shm-s">Secret (0 to {P - 1})</label>
        <input id="shm-s" className="mono" inputMode="numeric" value={secret} onChange={(e) => setSecret(e.target.value)} aria-invalid={bad(secret)} autoComplete="off" />
      </div>
      <div className="u-field">
        <label htmlFor="shm-a1">First random number</label>
        <input id="shm-a1" className="mono" inputMode="numeric" value={a1} onChange={(e) => setA1(e.target.value)} aria-invalid={bad(a1)} autoComplete="off" />
      </div>
      <div className="u-field">
        <label htmlFor="shm-a2">Second random number</label>
        <input id="shm-a2" className="mono" inputMode="numeric" value={a2} onChange={(e) => setA2(e.target.value)} aria-invalid={bad(a2)} autoComplete="off" />
      </div>
      <div className="u-field">
        <label htmlFor="shm-g">Who rebuilds</label>
        <select id="shm-g" value={group} onChange={(e) => setGroup(+e.target.value)}>{GROUPS.map((g, i) => <option key={i} value={i}>{g.map((x) => NAMES[x - 1]).join(", ")}</option>)}</select>
      </div>
      <div className="sp-wide">
        {!ok && <p className="u-err" role="alert">Use whole numbers from 0 to {P - 1}. Until then the stepper shows the lesson&apos;s numbers.</p>}
        <button type="button" className="u-link" onClick={reset} disabled={secret === String(SECRET) && a1 === String(COEFS[0]) && a2 === String(COEFS[1])}><ArrowCounterClockwise size={14} aria-hidden /> Put the lesson&apos;s numbers back</button>
      </div>
    </>
  )
  return <StepPlayer label="Shamir's scheme step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: any 3 of 5 rebuild 1234, 2 shares fit all 2087 secrets, and empty, zero, duplicate and oversized input are refused" />
}
