"use client"
// The figure for the Schnorr scrolly. `show` is keys, commit, challenge, response, check or luck. Each step adds rows to the one before.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { add, mul } from "@/lib/ecc"
import { D, EX, EX_Q, MESSAGE, show } from "./data"
import { TINY, luck } from "@/lib/signatures"
import "./sig.css"

type Row = { k: string; v: string; secret?: boolean; at: number }
const eQ = mul(TINY, EX.e, EX_Q)
const left = mul(TINY, EX.s, TINY.g)
const right = add(TINY, EX.R, eQ)
const sum = EX.k + EX.e * D
const odds = luck(EX_Q, MESSAGE)

const ROWS: Row[] = [
  { k: "private key d", v: String(D), secret: true, at: 0 },
  { k: "public key Q = d·G", v: `${D}G = ${show(EX_Q)}`, at: 0 },
  { k: "nonce k", v: String(EX.k), secret: true, at: 1 },
  { k: "commitment R = k·G", v: `${EX.k}G = ${show(EX.R)}`, at: 1 },
  { k: "challenge e", v: `hash(R, Q, "${MESSAGE}") = ${EX.e}`, at: 2 },
  { k: "response s = k + e·d", v: `${EX.k} + ${EX.e}×${D} = ${sum}, which is ${EX.s} mod 19`, at: 3 },
  { k: "signature sent", v: `(R, s) = (${show(EX.R)}, ${EX.s})`, at: 3 },
  { k: "left side s·G", v: `${EX.s}G = ${show(left)}`, at: 4 },
  { k: "e·Q", v: `${EX.e}Q = ${show(eQ)}`, at: 4 },
  { k: "right side R + e·Q", v: show(right), at: 4 },
  { k: "possible (R, s) pairs", v: String(odds.total), at: 5 },
  { k: "pairs that pass", v: `${odds.valid}, so 1 in 19`, at: 5 },
]
const STEPS: Record<string, { n: number; title: string }> = {
  keys: { n: 0, title: "1. Keys" },
  commit: { n: 1, title: "2. Commit" },
  challenge: { n: 2, title: "3. Challenge" },
  response: { n: 3, title: "4. Response" },
  check: { n: 4, title: "5. Check" },
  luck: { n: 5, title: "6. Luck on 19 points" },
}

function SigFigure({ show: key }: { show: string; cycle: boolean }): ReactNode {
  const st = STEPS[key]
  const rows = ROWS.filter((r) => r.at <= st.n)
  return (
    <figure className="scr-f" role="group" aria-label={st.title}>
      <figcaption>{st.title}: Alice signs &quot;{MESSAGE}&quot;</figcaption>
      <ul className="sg-rows">
        {rows.map((r) => (
          <li key={r.k} className={`${r.at === st.n ? "is-new" : "is-old"}${r.secret ? " is-secret" : ""}`}>
            <span>{r.k}</span><span className="mono">{r.v}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

export function SchnorrScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={SigFigure}>{children}</Scrolly>
}
