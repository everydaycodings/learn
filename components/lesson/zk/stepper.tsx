"use client"
// The from-scratch listing on the generic step player, with the one-time number, the challenge and a second challenge you can change.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { TOY, X, commit, extract, powMod, publicKey, respond, simulate, verify } from "@/lib/zk"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { q } from "./data"
import "./zk.css"

const D = { r: 5, c: 3, c2: 8 }
const opts = Array.from({ length: q }, (_, i) => i)

/** The square-and-multiply rows of modpow, written the way the listing runs. */
function trace(base: number, exp: number, m: number) {
  const rows: { bit: number; result: number; base: number }[] = []
  let result = 1
  let b = base % m
  for (let e = exp; e > 0; e >>= 1) {
    const bit = e & 1
    if (bit) result = (result * b) % m
    b = (b * b) % m
    rows.push({ bit, result, base: b })
  }
  return rows
}

export function ZkStepper({ listings }: { listings: CodeListing[] }) {
  const [r, setR] = useState(D.r)
  const [c, setC] = useState(D.c)
  const [c2, setC2] = useState(D.c2)
  const reset = () => { setR(D.r); setC(D.c); setC2(D.c2) }
  const id = r === D.r && c === D.c && c2 === D.c2

  const steps: PlayerStep[] = useMemo(() => {
    const y = publicKey(TOY, X)
    const R = BigInt(r), Cc = BigInt(c), C2 = BigInt(c2)
    const t = commit(TOY, R)
    const s = respond(TOY, R, Cc, X)
    const s2 = respond(TOY, R, C2, X)
    const left = powMod(TOY.g, s, TOY.p)
    const yc = powMod(y, Cc, TOY.p)
    const right = (t * yc) % TOY.p
    const tSim = simulate(TOY, y, Cc, 9n)
    const rows = trace(4, 7, 23)
    const got = c === c2 ? null : extract(TOY, Cc, s, C2, s2)
    return [
      {
        title: "Power on a clock: public key g^x",
        region: "modpow",
        figure: (
          <div className="zk-scroll">
            <table className="zk-tbl">
              <caption>modpow(4, 7, 23): 7 is 111 in binary, so the loop runs 3 times</caption>
              <thead><tr><th>binary digit</th><th>answer so far</th><th>base after squaring</th></tr></thead>
              <tbody>{rows.map((row, i) => <tr key={i}><td className="mono">{row.bit}</td><td className="mono">{row.result}</td><td className="mono">{row.base}</td></tr>)}</tbody>
            </table>
          </div>
        ),
        text: <p>The loop reads the exponent 7 one binary digit at a time, lowest first. A 1 multiplies the answer by the current base, and every round squares the base. The answer ends at {rows[rows.length - 1].result}, which is the public key y = {String(y)}. The same loop handles an exponent of 2047 binary digits in 2047 rounds, not in 2 to the power 2047 steps.</p>,
      },
      {
        title: "Commit and respond",
        region: "prove",
        figure: (
          <div className="zk-stp">
            <p><span className="zk-l">one-time r</span><span className="mono">{r}</span></p>
            <p><span className="zk-l">t = g^r</span><span className="mono">{String(t)}</span></p>
            <p><span className="zk-l">c</span><span className="mono">{c}</span></p>
            <p><span className="zk-l">s = r + c·x</span><span className="mono">{r} + {c} × 7 = {r + c * 7}, on the clock: {String(s)}</span></p>
          </div>
        ),
        text: <p>Change r or c under the player. t is a power of g, so it can only be one of the 11 numbers on the clock. The response s always lands between 0 and 10, because it is reduced by q = 11.</p>,
      },
      {
        title: "Vic checks",
        region: "verify",
        figure: (
          <div className="zk-stp">
            <p><span className="zk-l">g^s</span><span className="mono">4^{String(s)} = {String(left)}</span></p>
            <p><span className="zk-l">t × y^c</span><span className="mono">{String(t)} × {String(yc)} = {String(right)}</span></p>
            <p><span className="zk-l">verdict</span><span className="mono">{verify(TOY, y, t, Cc, s).ok ? "accepted" : "refused"}</span></p>
            <p><span className="zk-l">s + 11</span><span className="mono">{verify(TOY, y, t, Cc, s + 11n).ok ? "accepted" : "refused (out of range)"}</span></p>
          </div>
        ),
        text: <p>For any r and c the two sides are equal: that is completeness. The last row sends s + 11, which would pass the equation, and shows the range check turning it away.</p>,
      },
      {
        title: "Simulate without the secret",
        region: "simulate",
        figure: (
          <div className="zk-stp">
            <p><span className="zk-l">chosen first</span><span className="mono">c = {c}, s = 9</span></p>
            <p><span className="zk-l">t made up</span><span className="mono">{String(tSim)}</span></p>
            <p><span className="zk-l">verdict</span><span className="mono">{verify(TOY, y, tSim, Cc, 9n).ok ? "accepted" : "refused"}</span></p>
          </div>
        ),
        text: <p>The simulator never reads x. It picks c and s, then makes the t that fits. The result passes, yet it proves nothing, because it was made in the wrong order. A real proof has t first, then c.</p>,
      },
      {
        title: "Reuse r and lose x",
        region: "extract",
        figure: (
          <div className="zk-stp">
            <p><span className="zk-l">proof 1</span><span className="mono">c = {c}, s = {String(s)}</span></p>
            <p><span className="zk-l">proof 2</span><span className="mono">c = {c2}, s = {String(s2)} (same r)</span></p>
            <p><span className="zk-l">(s₁ − s₂) ÷ (c₁ − c₂)</span><span className="mono">{got === null ? "same challenge: nothing to divide" : `${String(got)}`}</span></p>
          </div>
        ),
        text: <p>Two responses to one t differ by (c₁ − c₂) × x. Divide by the challenge difference and x is left. Pick two different challenges and the answer is always 7.</p>,
      },
    ]
  }, [r, c, c2])

  const header = (
    <div className="zk-row">
      {([["One-time number r", r, setR], ["Challenge c", c, setC], ["Second challenge", c2, setC2]] as const).map(([label, v, set]) => (
        <div className="u-field" key={label}>
          <label>{label}<select value={v} onChange={(e) => set(+e.target.value)}>{opts.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        </div>
      ))}
      <button type="button" className="u-btn u-btn-quiet" onClick={reset} disabled={id}><ArrowCounterClockwise size={16} aria-hidden /> Reset</button>
    </div>
  )

  return <StepPlayer label="Schnorr proof, step by step" listings={listings} steps={steps} header={header} checkedLabel="Run for real: Python, C, Rust, Go and TypeScript print the same output, checked by the lesson's test run. The numbers here come from lib/zk.ts, which is also checked against the formula of RFC 3526 and the check of RFC 8235." />
}
