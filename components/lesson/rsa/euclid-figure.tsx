"use client"
// Euclid's algorithm on (e, phi), then the inverse it hands back.
import { useState } from "react"
import { egcd, euclidRows, modInverse } from "@/lib/rsa"
import "./rs.css"

export function EuclidFigure() {
  const [a, setA] = useState(3)
  const [m, setM] = useState(40)
  const rows = euclidRows(m, a)
  const g = rows[rows.length - 1].b
  const inv = modInverse(a, m)
  const [, x, y] = egcd(a, m)
  const range = (label: string, id: string, value: number, set: (v: number) => void, min: number, max: number) => (
    <div className="u-field">
      <label htmlFor={id}>{label}: {value}</label>
      <input id={id} className="u-range" type="range" min={min} max={max} value={value} onChange={(e) => set(+e.target.value)} />
    </div>
  )
  return (
    <figure className="rs-fig u-panel" aria-label="Euclid's algorithm and the modular inverse">
      <div className="rs-ctl">
        {range("e", "eu-a", a, setA, 2, 39)}
        {range("phi", "eu-m", m, setM, 40, 120)}
      </div>
      <div className="rs-scroll">
        <table className="rs-table">
          <caption className="sr-only">Each row divides the bigger number by the smaller and keeps the remainder</caption>
          <thead><tr><th scope="col">Bigger</th><th scope="col">Smaller</th><th scope="col">Fits</th><th scope="col">Left over</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className={r.r === 0 ? "is-hot" : undefined}><td>{r.a}</td><td>{r.b}</td><td>{r.q} times</td><td>{r.r}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {g === 1 && inv !== null
          ? `The last smaller number is 1, so gcd(${a}, ${m}) = 1 and an inverse exists: d = ${inv}. Check: ${a} × ${inv} = ${a * inv} = ${Math.floor((a * inv) / m)} × ${m} + 1. Working backwards gives ${a} × ${x} + ${m} × ${y} = 1.`
          : `The last smaller number is ${g}, not 1. ${a} and ${m} share the factor ${g}, so ${a} has no inverse on this clock and cannot be used as e.`}
      </p>
    </figure>
  )
}
