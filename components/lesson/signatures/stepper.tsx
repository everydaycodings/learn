"use client"
// Schnorr signing and verifying, on the generic step player: the code on the left, the numbers on the right. The private key and message are editable.
import { useMemo, useState } from "react"
import { WarningCircle } from "@phosphor-icons/react"
import { add, mul } from "@/lib/ecc"
import { TINY, sign, verify } from "@/lib/signatures"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { MESSAGE, keyOf, show } from "./data"
import "./sig.css"

function stepsFor(d: bigint, msg: string): PlayerStep[] {
  const Q = keyOf(d)
  const sg = sign(d, msg)
  const v = verify(Q, msg, sg)
  const sum = sg.k + sg.e * d
  const eQ = mul(TINY, sg.e, Q)
  const rows = (items: [string, string][]) => (
    <dl className="sg-kv">{items.map(([k, val]) => <div key={k}><dt>{k}</dt><dd className="mono">{val}</dd></div>)}</dl>
  )
  return [
    { title: "The curve", region: "curve", figure: rows([["curve", "y² = x³ + 2x + 2 mod 17"], ["generator G", "(5, 1)"], ["order of G", "19"]]), text: <p>The same point arithmetic as the elliptic-curves lesson: add two points, and multiply a point by a whole number with double and add. Everything below uses just <code>add</code> and <code>multiply</code>.</p> },
    { title: "The challenge", region: "challenge", figure: rows([["hashed", `R, Q and "${msg}"`], ["e", String(sg.e)]]), text: <p>The challenge hashes the commitment, the public key and the message together, then folds the 32 hash bytes onto a clock of 19. Here e = {String(sg.e)}. It needs R, so R has to be chosen first.</p> },
    { title: "Pick the nonce", region: "sign", figure: rows([["private key d", String(d)], ["nonce k", String(sg.k)]]), text: <p>The nonce comes from hashing the private key and the message, so it is the same for the same message and different for another. Here k = {String(sg.k)}, a number from 1 to 18. It is a secret, and it must never repeat for a different message.</p> },
    { title: "Commit", region: "sign", figure: rows([["R = k·G", `${sg.k}G = ${show(sg.R)}`]]), text: <p>R is the generator hopped k times: {show(sg.R)}. R goes into the signature. k does not.</p> },
    { title: "Respond", region: "sign", figure: rows([["e", String(sg.e)], ["s = k + e·d", `${sg.k} + ${sg.e}×${d} = ${sum}`], ["s mod 19", String(sg.s)]]), text: <p>The response is k + e × d, on a clock of 19: {String(sum)} is {String(sg.s)}. The signature is the pair (R, s).</p> },
    { title: "Verify: recompute the challenge", region: "verify", figure: rows([["e from R, Q, message", String(v.e)]]), text: <p>The verifier has the message, R, s and the public key. It hashes R, Q and the message and gets the same e = {String(v.e)}. It never sees d or k.</p> },
    { title: "Verify: both sides", region: "verify", figure: rows([["s·G", `${sg.s}G = ${show(v.left)}`], ["e·Q", `${sg.e}Q = ${show(eQ)}`], ["R + e·Q", show(add(TINY, sg.R, eQ))]]), text: <p>{v.ok ? "Both sides are the same point, so the signature is accepted." : "The sides differ, so the signature is rejected."} s·G = (k + e·d)·G = k·G + e·(d·G) = R + e·Q: that is why an honest signature always passes.</p> },
    { title: "Try changing things", region: "demo", figure: rows([["genuine", String(v.ok)], ["message with a 0 added", String(verify(Q, msg + "0", sg).ok)], ["s + 1", String(verify(Q, msg, { R: sg.R, s: (sg.s + 1n) % 19n }).ok)]]), text: <p>The demo at the end of the listing changes the message, then s, then the key, and each check fails. With so few numbers an edit can pass by luck, about 1 in 19.</p> },
  ]
}

export function SchnorrStepper({ listings }: { listings: CodeListing[] }) {
  const [dText, setDText] = useState("9")
  const [msg, setMsg] = useState(MESSAGE)
  const ok = /^\d+$/.test(dText) && +dText >= 1 && +dText <= 18
  const d = ok ? BigInt(dText) : 9n
  const steps = useMemo(() => stepsFor(d, msg), [d, msg])
  const header = (
    <>
      <div className="u-field">
        <label htmlFor="sg-st-d">Private key d (1 to 18)</label>
        <input id="sg-st-d" inputMode="numeric" className="mono" value={dText} onChange={(e) => setDText(e.target.value)} autoComplete="off" aria-invalid={!ok} aria-describedby={ok ? undefined : "sg-st-err"} />
        {!ok && <p id="sg-st-err" className="u-err" role="alert"><WarningCircle size={16} weight="fill" aria-hidden /> Enter a whole number from 1 to 18. The stepper keeps showing {String(d)}.</p>}
      </div>
      <div className="u-field">
        <label htmlFor="sg-st-m">Message</label>
        <input id="sg-st-m" value={msg} onChange={(e) => setMsg(e.target.value)} autoComplete="off" spellCheck={false} />
      </div>
    </>
  )
  return <StepPlayer label="Sign and verify, step by step" listings={listings} steps={steps} header={header} />
}
