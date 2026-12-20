"use client"
// The figure for the level 2 scrolly: the running example's keys appear one value at a time.
import type { ReactNode } from "react"
import { EXAMPLE, encryptWord, makeKeys, modPow } from "@/lib/rsa"
import { Scrolly } from "../scrolly"
import { Cells, Pill, lettersOf, numbersOf } from "./parts"
import "./rs.css"

const K = makeKeys(EXAMPLE.p, EXAMPLE.q)!
const CIPHER = encryptWord(EXAMPLE.word, K.n, K.e)
const ORDER = ["primes", "n", "phi", "e", "d", "lock", "unlock"]

function RsaFigure({ show }: { show: string }) {
  const at = ORDER.indexOf(show)
  const line = (i: number, label: string, text: ReactNode) => (i <= at ? <li key={label}><b>{label}</b><span className={i === at ? "u-verdict" : undefined}>{text}</span></li> : null)
  return (
    <figure className="scr-f" role="group" aria-label={`Making and using the key, step ${at + 1} of ${ORDER.length}`}>
      <figcaption>Our key, built one value at a time</figcaption>
      <ul className="rs-lines">
        {line(0, "Two secret primes", `p = ${K.p}, q = ${K.q}`)}
        {line(1, "The modulus (public)", `n = ${K.p} × ${K.q} = ${K.n}`)}
        {line(2, "Phi (secret)", `phi = ${K.p - 1} × ${K.q - 1} = ${K.phi}`)}
        {line(3, "Public exponent", `e = ${K.e}, since gcd(${K.e}, ${K.phi}) = 1`)}
        {line(4, "Private exponent", `d = ${K.d}, since ${K.e} × ${K.d} = ${K.e * K.d} = 2 × ${K.phi} + 1`)}
      </ul>
      {at >= 3 && <div className="rs-pills"><Pill kind="public">Public key: n = {K.n}, e = {K.e}</Pill>{at >= 4 && <Pill kind="private">Private key: d = {K.d}</Pill>}</div>}
      {at >= 5 && (
        <>
          <Cells label="Letters" values={lettersOf(EXAMPLE.word)} />
          <Cells label="Numbers" values={numbersOf(EXAMPLE.word)} />
          <Cells label="Locked with e" values={CIPHER} tone="lock" />
        </>
      )}
      {at >= 6 && <Cells label="Unlocked with d" values={CIPHER.map((c) => modPow(c, K.d, K.n))} />}
    </figure>
  )
}

export const RsaScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={RsaFigure}>{children}</Scrolly>
