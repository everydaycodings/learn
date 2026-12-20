"use client"
// Double-and-add on the generic step player: the code on the left, the dots and the running total on the right.
import { useMemo, useState } from "react"
import { WarningCircle } from "@phosphor-icons/react"
import { TINY, add, mulSteps, type Point } from "@/lib/ecc"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { DotGrid, TRAIL, kOf, type Mark } from "./dots"
import { working } from "./clock"
import "./ecc.css"

const num = (p: Point) => (p ? { x: Number(p.x), y: Number(p.y) } : null)
const show = (p: Point) => (p ? `(${p.x}, ${p.y})` : "infinity")
const G = TINY.g

function bitsRow(bits: string, at: number) {
  return (
    <ol className="ec-bits" aria-label={`Bits of k: ${bits}`}>
      {[...bits].map((b, i) => <li key={i} className={i === at ? "is-now" : i < at ? "is-done" : undefined}>{b}</li>)}
    </ol>
  )
}

function stepsFor(k: number): PlayerStep[] {
  const bits = k.toString(2)
  const hops = mulSteps(TINY, BigInt(k), G)
  const g = TRAIL[0], g2 = TRAIL[1]
  const w = working(g, g)
  const out: PlayerStep[] = [
    {
      title: "Divide on the clock", region: "inverse",
      figure: <p className="ec-big mono">2 × 9 = 18 = 1 (mod 17)</p>,
      text: <p>There is no division on a clock, so we multiply by an inverse: the number that gives 1. The inverse of 2 is 9, because 2 × 9 = 18, and 18 is 1 on a clock of 17. The code finds it by trying every number, which is fine for 17.</p>,
    },
    {
      title: "Add two points", region: "add",
      figure: <DotGrid marks={[{ kind: "p", at: g, label: "G" }, { kind: "sum", at: g2, label: "2G" }]} label="G plus G is 2G" className="ec-small" />,
      text: <><p>Adding G to itself needs the tangent slope, then the new x and y. Here is the working for G + G on the clock:</p><ol className="ec-work mono">{w.lines.map((l, i) => <li key={i}>{l}</li>)}</ol></>,
    },
  ]
  hops.forEach((h, i) => {
    const dbl = add(TINY, h.from, h.from)
    const marks: Mark[] = []
    const to = num(h.to)
    if (to) marks.push({ kind: "sum", at: to, label: `${kOf(to)}G` })
    out.push({
      title: `Bit ${i + 1} of ${bits.length}: ${h.bit}`, region: "multiply",
      figure: <div className="ec-fig-col">{bitsRow(bits, i)}<DotGrid trail={0} marks={marks} label={`After ${i + 1} bits the total is ${show(h.to)}`} className="ec-small" /></div>,
      text: (
        <p>
          Double the total: {show(h.from)} + {show(h.from)} = {show(dbl)}.{" "}
          {h.bit === "1" ? <>The bit is 1, so add G once more: {show(dbl)} + {show(G)} = {show(h.to)}.</> : <>The bit is 0, so nothing is added.</>}{" "}
          The total is {to ? `${kOf(to)}G` : "the point at infinity"}.
        </p>
      ),
    })
  })
  const end = num(hops[hops.length - 1].to)
  out.push({
    title: `The answer: ${k}G`, region: "demo",
    figure: <DotGrid trail={0} marks={end ? [{ kind: "sum", at: end, label: `${k}G` }] : []} label={`${k}G is ${show(hops[hops.length - 1].to)}`} className="ec-small" />,
    text: <p>{k}G = {show(hops[hops.length - 1].to)}, after {bits.length} doublings and {[...bits].filter((b) => b === "1").length} additions, not {k - 1} one-by-one additions. For a 256-bit number that is at most about 256 doublings and 256 additions.</p>,
  })
  return out
}

export function EccStepper({ listings }: { listings: CodeListing[] }) {
  const [text, setText] = useState("13")
  const k = /^\d+$/.test(text) ? +text : 0
  const ok = k >= 1 && k <= 18
  const [run, setRun] = useState(13)
  const steps = useMemo(() => stepsFor(run), [run])
  function edit(v: string) {
    setText(v)
    if (/^\d+$/.test(v) && +v >= 1 && +v <= 18) setRun(+v)
  }
  const header = (
    <div className="u-field">
      <label htmlFor="ec-k">Private key k (1 to 18)</label>
      <input id="ec-k" inputMode="numeric" className="mono" value={text} onChange={(e) => edit(e.target.value)} autoComplete="off" aria-invalid={!ok} aria-describedby={ok ? undefined : "ec-k-err"} />
      {!ok && <p id="ec-k-err" className="u-err" role="alert"><WarningCircle size={16} weight="fill" aria-hidden /> Enter a whole number from 1 to 18. The stepper keeps showing {run}G.</p>}
    </div>
  )
  return <StepPlayer label="Double and add, step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: prints 2G, 13G, 19G and the shared point" />
}
