"use client"
// Square and multiply, one binary digit at a time.
import { powSteps } from "@/lib/rsa"
import { useState } from "react"
import "./rs.css"

export function PowerFigure() {
  const [base, setBase] = useState(7)
  const [exp, setExp] = useState(27)
  const [n, setN] = useState(55)
  const steps = powSteps(base, exp, n)
  const range = (label: string, value: number, set: (v: number) => void, min: number, max: number) => (
    <div className="u-field">
      <label htmlFor={`pw-${label}`}>{label}: {value}</label>
      <input id={`pw-${label}`} className="u-range" type="range" min={min} max={max} value={value} onChange={(e) => set(+e.target.value)} />
    </div>
  )
  const last = steps[steps.length - 1].result
  return (
    <figure className="rs-fig u-panel" aria-label="Square and multiply">
      <div className="rs-ctl">
        {range("Base", base, setBase, 2, 30)}
        {range("Exponent", exp, setExp, 1, 60)}
        {range("Clock size", n, setN, 5, 100)}
      </div>
      <div className="rs-scroll">
        <table className="rs-table">
          <caption className="sr-only">One row per binary digit of the exponent, lowest digit first</caption>
          <thead><tr><th scope="col">Digit</th><th scope="col">Square so far</th><th scope="col">Multiply?</th><th scope="col">Answer so far</th></tr></thead>
          <tbody>
            {steps.map((s, i) => (
              <tr key={i} className={s.multiplied ? "is-hot" : undefined}>
                <td>{s.bit}</td><td>{base}<sup>{2 ** i}</sup> mod {n} = {s.square}</td><td>{s.multiplied ? "yes" : "no"}</td><td>{s.result}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {base}<sup>{exp}</sup> mod {n} = {last}, found with {steps.length - 1} {steps.length === 2 ? "squaring" : "squarings"}. The exponent in binary is {exp.toString(2)}.
      </p>
    </figure>
  )
}
