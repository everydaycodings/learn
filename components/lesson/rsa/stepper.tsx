"use client"
// RSA on the generic step player: pick the primes and the word, and the code's six parts light up in turn.
import { useId, useMemo, useState, type ReactNode } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { EXAMPLE, clean, egcd, encryptWord, euclidRows, gcd, makeKeys, modPow, numberLetter, powSteps, primesBelow, problem } from "@/lib/rsa"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Cells, lettersOf, numbersOf } from "./parts"
import "./rs.css"

const PRIMES = primesBelow(60)

export function RsaStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [p, setP] = useState(EXAMPLE.p)
  const [q, setQ] = useState(EXAMPLE.q)
  const [text, setText] = useState(EXAMPLE.word)
  const word = clean(text).slice(0, 8) || "A"
  const bad = problem(p, q)
  const k = useMemo(() => makeKeys(bad ? EXAMPLE.p : p, bad ? EXAMPLE.q : q)!, [p, q, bad])

  const steps: PlayerStep[] = useMemo(() => {
    const phi = k.phi
    const tried: number[] = []
    for (let e = 3; e <= k.e; e += 2) tried.push(e)
    const first = numbersOf(word)[0]
    const pw = powSteps(first, k.e, k.n)
    const nums = numbersOf(word)
    const cipher = encryptWord(word, k.n, k.e)
    const rows = euclidRows(phi, k.e)
    const [, x, y] = egcd(k.e, phi)
    const wrap = (n: ReactNode) => <div className="rs-fig">{n}</div>
    return [
      {
        title: "gcd: do e and phi share a factor?", region: "gcd",
        figure: wrap(<ul className="rs-lines">{tried.map((e) => <li key={e}><b>gcd({e}, {phi})</b><span>{gcd(e, phi)}{gcd(e, phi) === 1 ? ", so e = " + e + " works" : ", so try the next odd number"}</span></li>)}</ul>),
        text: <p>Euclid&apos;s loop swaps (a, b) for (b, a mod b) until b is 0. We need an e whose gcd with phi = {phi} is 1, so that d can exist. Start at 3 and go up by 2 until it works: here e = {k.e}.</p>,
      },
      {
        title: "inverse: find d", region: "inverse",
        figure: wrap(<><div className="rs-scroll"><table className="rs-table"><thead><tr><th scope="col">Bigger</th><th scope="col">Smaller</th><th scope="col">Fits</th><th scope="col">Left over</th></tr></thead><tbody>{rows.map((r, i) => <tr key={i}><td>{r.a}</td><td>{r.b}</td><td>{r.q}</td><td>{r.r}</td></tr>)}</tbody></table></div><p className="rs-eq">{k.e} × {x} + {phi} × {y} = 1, so d = {k.d}</p></>),
        text: <p>The same loop, with a second column that tracks how many copies of e each remainder is made of. It ends with e × x + phi × y = 1. Taking that mod phi leaves e × x ≡ 1, so d is x brought into 0 to {phi - 1}: d = {k.d}.</p>,
      },
      {
        title: "power: square and multiply", region: "power",
        figure: wrap(<><div className="rs-scroll"><table className="rs-table"><thead><tr><th scope="col">Digit</th><th scope="col">Square</th><th scope="col">Answer</th></tr></thead><tbody>{pw.map((s, i) => <tr key={i} className={s.multiplied ? "is-hot" : undefined}><td>{s.bit}</td><td>{s.square}</td><td>{s.result}</td></tr>)}</tbody></table></div></>),
        text: <p>The power function, shown for our first letter {word[0]} = {first} to the power {k.e}, mod {k.n}. Each row is one binary digit of the exponent {k.e}. The answer is {pw[pw.length - 1].result}.</p>,
      },
      {
        title: "keys: put it together", region: "keys",
        figure: wrap(<Cells label="Key values" values={[`p ${k.p}`, `q ${k.q}`, `n ${k.n}`, `phi ${k.phi}`, `e ${k.e}`, `d ${k.d}`]} tone="key" />),
        text: <p>n = {k.p} × {k.q} = {k.n} and phi = {k.p - 1} × {k.q - 1} = {k.phi}. The public key is (n, e) = ({k.n}, {k.e}). The private key is d = {k.d}, and it needs p and q to be found.</p>,
      },
      {
        title: "encrypt: lock each number", region: "encrypt",
        figure: wrap(<><Cells label="Letters" values={lettersOf(word)} /><Cells label="Numbers" values={nums} /><Cells label="Locked" values={cipher} tone="lock" /></>),
        text: <p>Each letter becomes its place in the alphabet, and each number m becomes m<sup>{k.e}</sup> mod {k.n}. Only n and e are used.</p>,
      },
      {
        title: "decrypt: unlock each number", region: "decrypt",
        figure: wrap(<><Cells label="Locked" values={cipher} tone="lock" /><Cells label="Unlocked" values={cipher.map((c) => numberLetter(modPow(c, k.d, k.n)))} /></>),
        text: <p>Each locked number c becomes c<sup>{k.d}</sup> mod {k.n}, and the place in the alphabet turns back into a letter.</p>,
      },
    ]
  }, [k, word])

  const pick = (id: string, label: string, v: number, set: (n: number) => void) => (
    <div className="u-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={v} onChange={(e) => set(+e.target.value)}>{PRIMES.map((x) => <option key={x} value={x}>{x}</option>)}</select>
    </div>
  )
  const header = (
    <>
      {pick(`${uid}-p`, "Prime p", p, setP)}
      {pick(`${uid}-q`, "Prime q", q, setQ)}
      <div className="u-field">
        <label htmlFor={`${uid}-w`}>Word</label>
        <input id={`${uid}-w`} value={text} maxLength={8} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} />
      </div>
      {bad && <p className="u-err sp-wide" role="alert">{bad} Showing p = {EXAMPLE.p}, q = {EXAMPLE.q} instead.</p>}
    </>
  )
  return <StepPlayer label="Run RSA step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: n=55 phi=40 e=3 d=27, HELLO locks and unlocks" />
}
