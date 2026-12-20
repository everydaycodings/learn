"use client"
// Diffie–Hellman on the generic step player: change the two secrets, and the four parts of the code light up in turn.
import { useId, useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { EXAMPLE, discreteLog, powSteps, powerTable, publicValue, sharedSecret } from "@/lib/dh"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Num } from "./parts"
import "./dh.css"

const { p, g } = EXAMPLE
const clampSecret = (n: number) => Math.min(p - 1, Math.max(1, Math.round(n) || 1))

export function DhStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [a, setA] = useState(EXAMPLE.a)
  const [b, setB] = useState(EXAMPLE.b)
  const steps: PlayerStep[] = useMemo(() => {
    const A = publicValue(g, a, p), B = publicValue(g, b, p)
    const sa = sharedSecret(B, a, p), sb = sharedSecret(A, b, p)
    const pw = powSteps(g, a, p)
    const dl = discreteLog(g, A, p)
    const seq = powerTable(g, p).slice(0, dl.steps)
    const wrap = (n: React.ReactNode) => <div className="dh-fig">{n}</div>
    return [
      {
        title: "power: a number on a clock", region: "power",
        figure: wrap(
          <div className="dh-scroll"><table className="dh-table">
            <caption className="sr-only">Square and multiply for {g} to the power {a}</caption>
            <thead><tr><th scope="col">Digit</th><th scope="col">Square</th><th scope="col">Answer</th></tr></thead>
            <tbody>{pw.map((s, i) => <tr key={i} className={s.multiplied ? "is-hot" : undefined}><td>{s.bit}</td><td>{s.square}</td><td>{s.result}</td></tr>)}</tbody>
          </table></div>,
        ),
        text: <p>The one tool the whole exchange needs: base to the power exp on a clock of p, without ever building the huge number. Shown for Alice&apos;s {g}<sup>{a}</sup> mod {p}: each row is one binary digit of {a}, and the answer is {pw[pw.length - 1].result}.</p>,
      },
      {
        title: "publics: what each side sends", region: "publics",
        figure: wrap(<div className="dh-cols"><div className="dh-row"><span className="u-cap">Alice sends</span><Num label={`${g}^${a} mod ${p}`} value={A} /></div><div className="dh-row"><span className="u-cap">Bob sends</span><Num label={`${g}^${b} mod ${p}`} value={B} /></div></div>),
        text: <p>The clock {p} and the base {g} are public. Alice keeps a = {a} and sends A = {A}. Bob keeps b = {b} and sends B = {B}. These two numbers are all that crosses the wire.</p>,
      },
      {
        title: "shared: both sides compute", region: "shared",
        figure: wrap(<><div className="dh-cols"><div className="dh-row"><span className="u-cap">Alice: {B}^{a} mod {p}</span><Num label="result" value={sa} tone="key" hot /></div><div className="dh-row"><span className="u-cap">Bob: {A}^{b} mod {p}</span><Num label="result" value={sb} tone="key" hot /></div></div></>),
        text: <p>Alice raises Bob&apos;s B to her secret, and Bob raises Alice&apos;s A to his. Both are {g} to the power {a} × {b}, so both get {sa}. {sa === sb ? "They match." : "They differ, which should never happen."}</p>,
      },
      {
        title: "eve: try every power", region: "eve",
        figure: wrap(
          <ul className="dh-strip" aria-label={`Powers of ${g} that Eve tried`}>
            {seq.map((v, i) => <li key={i} className={i === seq.length - 1 ? "is-hit" : undefined}><small>{g}<sup>{i + 1}</sup></small>{v}</li>)}
          </ul>,
        ),
        text: <p>Eve knows {p}, {g} and A = {A}. She multiplies by {g} again and again until she meets {A}. That takes {dl.steps} {dl.steps === 1 ? "try" : "tries"}, so a = {dl.x}. On a clock this small it is instant. Each extra digit of p makes it much slower.</p>,
      },
    ]
  }, [a, b])
  const field = (id: string, label: string, v: number, set: (n: number) => void) => (
    <div className="u-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" min={1} max={p - 1} value={v} onChange={(e) => set(clampSecret(+e.target.value))} />
    </div>
  )
  const header = <>{field(`${uid}-a`, "Alice's secret a (1 to 22)", a, setA)}{field(`${uid}-b`, "Bob's secret b (1 to 22)", b, setB)}</>
  return <StepPlayer label="Run Diffie–Hellman step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: A=8 B=19, both sides get 2, Eve needs 6 tries" />
}
