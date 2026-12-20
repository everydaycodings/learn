"use client"
// The signature figure: pick both secrets, watch both sides reach the same number, and see what an eavesdropper has.
import { useId, useState } from "react"
import { EXAMPLE, discreteLog, publicValue, sharedSecret, validPublic } from "@/lib/dh"
import { Num } from "./parts"
import "./dh.css"

const { p, g } = EXAMPLE

export function Playground() {
  const uid = useId()
  const [a, setA] = useState(EXAMPLE.a)
  const [b, setB] = useState(EXAMPLE.b)
  const [eve, setEve] = useState(false)
  const A = publicValue(g, a, p), B = publicValue(g, b, p)
  const sa = sharedSecret(B, a, p), sb = sharedSecret(A, b, p)
  const found = discreteLog(g, A, p)
  const weak = !validPublic(A, p) || !validPublic(B, p)
  const slider = (id: string, label: string, v: number, set: (n: number) => void) => (
    <div className="u-field">
      <label htmlFor={id}>{label}: {v}</label>
      <input id={id} className="u-range" type="range" min={1} max={p - 1} value={v} onChange={(e) => { set(+e.target.value); setEve(false) }} />
    </div>
  )
  return (
    <figure className="dh-fig u-panel" aria-label="Diffie–Hellman with your own secrets">
      <div className="dh-ctl">{slider(`${uid}-a`, "Alice's secret a", a, setA)}{slider(`${uid}-b`, "Bob's secret b", b, setB)}</div>
      <div className="dh-row"><span className="u-cap">Agreed in public</span><div className="dh-nums"><Num label="clock" value={p} /><Num label="base" value={g} /></div></div>
      <div className="dh-cols">
        <div className="dh-col">
          <h4>Alice</h4>
          <div className="dh-row"><span className="u-cap">Keeps</span><Num label="secret a" value={a} tone="key" /></div>
          <div className="dh-row"><span className="u-cap">Sends {g}<sup>{a}</sup> mod {p}</span><Num label="A" value={A} /></div>
          <div className="dh-row"><span className="u-cap">Computes {B}<sup>{a}</sup> mod {p}</span><Num label="result" value={sa} tone="key" hot /></div>
        </div>
        <div className="dh-col">
          <h4>Bob</h4>
          <div className="dh-row"><span className="u-cap">Keeps</span><Num label="secret b" value={b} tone="key" /></div>
          <div className="dh-row"><span className="u-cap">Sends {g}<sup>{b}</sup> mod {p}</span><Num label="B" value={B} /></div>
          <div className="dh-row"><span className="u-cap">Computes {A}<sup>{b}</sup> mod {p}</span><Num label="result" value={sb} tone="key" hot /></div>
        </div>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {sa === sb ? `Both sides arrive at ${sa}. Nobody sent it.` : "The two sides disagree, which should never happen."}
        {weak ? ` Careful: one public value is ${!validPublic(A, p) ? A : B}, and a value of 1 or ${p - 1} is a bad one. Whatever the other side's secret, the shared number can only be 1 or ${p - 1}.` : ""}
      </p>
      <div className="dh-eve">
        <span className="u-cap">The eavesdropper sees only these four numbers</span>
        <div className="dh-nums"><Num label="clock" value={p} /><Num label="base" value={g} /><Num label="Alice sent" value={A} /><Num label="Bob sent" value={B} /></div>
        {!eve ? (
          <div><button type="button" className="u-btn-quiet" onClick={() => setEve(true)}>Let the eavesdropper search for Alice&apos;s secret</button></div>
        ) : (
          <p className="u-why" role="status" aria-live="polite">
            She tries {g}<sup>1</sup>, {g}<sup>2</sup>, {g}<sup>3</sup> and so on until a power equals {A}. {found.x !== null
              ? `It takes her ${found.steps} ${found.steps === 1 ? "try" : "tries"}: a = ${found.x}. Then ${B}^${found.x} mod ${p} = ${sharedSecret(B, found.x, p)}, the shared secret. On a clock this small anyone can do it. The break-it lab makes the clock bigger.`
              : "No power reaches it."}
          </p>
        )}
      </div>
    </figure>
  )
}
