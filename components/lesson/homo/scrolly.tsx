"use client"
// Level 2 figure: the five moves of Paillier on the running example, one step at a time.
import type { ReactNode } from "react"
import { KEY, L, R_A, R_B, VOTE_A, VOTE_B, addC, decrypt, encrypt, powmod, scaleC } from "@/lib/homo"
import { Scrolly } from "../scrolly"
import { Chip, Row } from "./parts"
import "./homo.css"

const n = KEY.n, n2 = KEY.n2
const cA = encrypt(KEY, VOTE_A, R_A), cB = encrypt(KEY, VOTE_B, R_B), cS = addC(KEY, cA, cB), cD = scaleC(KEY, cA, 2n)
const hidden = 1n + VOTE_A * n
const noise = powmod(R_A, n, n2)
const x = powmod(cS, KEY.lam, n2)
const S = (v: bigint) => String(v)

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "key") return (
    <ol className="homo-flow">
      <Row title="Two secret primes"><Chip kind="key">5</Chip><Chip kind="key">7</Chip></Row>
      <Row title="Public: n"><span className="homo-op num">5 × 7 =</span><Chip kind="open">{S(n)}</Chip></Row>
      <Row title="Secret: lam"><span className="homo-op num">lcm(4, 6) =</span><Chip kind="key">{S(KEY.lam)}</Chip></Row>
      <Row title="Secret: mu"><span className="homo-op num">{S(KEY.lam)} × mu leaves 1 mod {S(n)}</span><Chip kind="key">{S(KEY.mu)}</Chip></Row>
    </ol>
  )
  if (show === "lock") return (
    <ol className="homo-flow">
      <Row title="The number"><Chip kind="open">{S(VOTE_A)}</Chip></Row>
      <Row title="Hide it in the n part"><span className="homo-op num">1 + {S(VOTE_A)} × {S(n)} =</span><Chip kind="open">{S(hidden)}</Chip></Row>
      <Row title="Random mask"><span className="homo-op num">r = {S(R_A)}: {S(R_A)}^{S(n)} mod {S(n2)} =</span><Chip kind="open">{S(noise)}</Chip></Row>
      <Row title="Multiply, mod n squared"><span className="homo-op num">{S(hidden)} × {S(noise)} mod {S(n2)} =</span><Chip kind="locked">{S(cA)}</Chip></Row>
    </ol>
  )
  if (show === "add") return (
    <ol className="homo-flow">
      <Row title="Locked 12"><Chip kind="locked">{S(cA)}</Chip></Row>
      <Row title="Locked 9"><Chip kind="locked">{S(cB)}</Chip></Row>
      <Row title="Multiply, mod n squared"><span className="homo-op num">{S(cA)} × {S(cB)} mod {S(n2)} =</span><Chip kind="locked">{S(cS)}</Chip></Row>
      <Row title="Inside"><span className="homo-op">12 + 9, which nobody can see yet</span></Row>
    </ol>
  )
  if (show === "open") return (
    <ol className="homo-flow">
      <Row title="Raise to lam"><span className="homo-op num">{S(cS)}^{S(KEY.lam)} mod {S(n2)} =</span><Chip kind="key">{S(x)}</Chip></Row>
      <Row title="L: take 1 off, divide by n"><span className="homo-op num">({S(x)} − 1) / {S(n)} =</span><Chip kind="key">{S(L(x, n))}</Chip></Row>
      <Row title="Times mu, mod n"><span className="homo-op num">{S(L(x, n))} × {S(KEY.mu)} mod {S(n)} =</span><Chip kind="open">{S(decrypt(KEY, cS))}</Chip></Row>
    </ol>
  )
  return (
    <ol className="homo-flow">
      <Row title="Locked 12"><Chip kind="locked">{S(cA)}</Chip></Row>
      <Row title="Square it"><span className="homo-op num">{S(cA)}^2 mod {S(n2)} =</span><Chip kind="locked">{S(cD)}</Chip></Row>
      <Row title="Opens to"><Chip kind="open">{S(decrypt(KEY, cD))}</Chip><span className="homo-op">which is 12 × 2</span></Row>
    </ol>
  )
}
export function HomoScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
