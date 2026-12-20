"use client"
// Two small figures: square and multiply for one power, and the walk of a base around the clock (generators).
import { useId, useState } from "react"
import { EXAMPLE, order, powSteps, powerTable } from "@/lib/dh"
import "./dh.css"

const { p } = EXAMPLE

function Range({ id, label, value, set, min, max }: { id: string; label: string; value: number; set: (v: number) => void; min: number; max: number }) {
  return (
    <div className="u-field">
      <label htmlFor={id}>{label}: {value}</label>
      <input id={id} className="u-range" type="range" min={min} max={max} value={value} onChange={(e) => set(+e.target.value)} />
    </div>
  )
}

/** Square and multiply on the clock of 23, one binary digit at a time. */
export function PowerFigure() {
  const uid = useId()
  const [base, setBase] = useState(EXAMPLE.g)
  const [exp, setExp] = useState(EXAMPLE.b)
  const steps = powSteps(base, exp, p)
  const last = steps[steps.length - 1].result
  return (
    <figure className="dh-fig u-panel" aria-label="Square and multiply on a clock of 23">
      <div className="dh-ctl">
        <Range id={`${uid}-b`} label="Base" value={base} set={setBase} min={2} max={22} />
        <Range id={`${uid}-e`} label="Exponent" value={exp} set={setExp} min={1} max={40} />
      </div>
      <div className="dh-scroll">
        <table className="dh-table">
          <caption className="sr-only">One row per binary digit of the exponent, lowest digit first</caption>
          <thead><tr><th scope="col">Digit</th><th scope="col">Square so far</th><th scope="col">Multiply it in?</th><th scope="col">Answer so far</th></tr></thead>
          <tbody>
            {steps.map((s, i) => (
              <tr key={i} className={s.multiplied ? "is-hot" : undefined}>
                <td>{s.bit}</td><td>{base}<sup>{2 ** i}</sup> mod {p} = {s.square}</td><td>{s.multiplied ? "yes" : "no"}</td><td>{s.result}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {base}<sup>{exp}</sup> mod {p} = {last}, from {steps.length - 1} squaring{steps.length === 2 ? "" : "s"} and {steps.filter((s) => s.multiplied).length} multiplying-in step{steps.filter((s) => s.multiplied).length === 1 ? "" : "s"}. The exponent {exp} is {exp.toString(2)} in binary, and the shaded rows are its 1 digits.
      </p>
    </figure>
  )
}

const R = 66, C = 80
const pt = (n: number) => { const t = ((n - 1) / (p - 1)) * Math.PI * 2 - Math.PI / 2; return [Math.round((C + R * Math.cos(t)) * 10) / 10, Math.round((C + R * Math.sin(t)) * 10) / 10] as const }

/** The powers of a base around the clock: which numbers they visit, and whether that is all of them. */
export function GeneratorFigure() {
  const uid = useId()
  const [g, setG] = useState(2)
  const table = powerTable(g, p)
  const ord = order(g, p)
  const seq = table.slice(0, ord)
  const visited = new Set(seq)
  const all = ord === p - 1
  const path = seq.map((v, i) => `${i ? "L" : "M"}${pt(v).join(" ")}`).join(" ") + (seq.length ? ` L${pt(seq[0]).join(" ")}` : "")
  return (
    <figure className="dh-fig u-panel" aria-label="The powers of a base on a clock of 23">
      <div className="dh-ctl"><Range id={`${uid}-g`} label="Base g" value={g} set={setG} min={1} max={22} /></div>
      <svg className="dh-ring" viewBox="0 0 160 160" role="img" aria-label={`Powers of ${g} visit ${visited.size} of the ${p - 1} numbers`}>
        <path d={path} />
        {Array.from({ length: p - 1 }, (_, k) => k + 1).map((n) => {
          const [x, y] = pt(n)
          return <g key={n}><circle className={`dh-ring-node${visited.has(n) ? " is-visited" : ""}`} cx={x} cy={y} r={7.5} /><text x={x} y={y}>{n}</text></g>
        })}
      </svg>
      <ul className="dh-strip" aria-label={`The powers of ${g}, in order`}>
        {seq.map((v, i) => <li key={i} className={v === 1 ? "is-one" : undefined}><small>{g}<sup>{i + 1}</sup></small>{v}</li>)}
      </ul>
      <p className="u-verdict" role="status" aria-live="polite">
        {all
          ? `Powers of ${g} visit all ${p - 1} numbers before they come back to 1. ${g} is a generator for this clock.`
          : `Powers of ${g} come back to 1 after ${ord} step${ord === 1 ? "" : "s"} and visit only ${visited.size} of the ${p - 1} numbers. ${g} is not a generator.${visited.size <= 2 ? ` Any public value built from it is one of ${visited.size === 1 ? "just 1" : "just these two"}, so a listener guesses it at once.` : ""}`}
      </p>
    </figure>
  )
}

