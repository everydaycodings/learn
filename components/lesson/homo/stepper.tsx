"use client"
// The from-scratch listing on the generic step player, with two numbers you can change.
import { useId, useMemo, useState } from "react"
import { KEY, L, R_A, R_B, addC, decrypt, encrypt, powmod, scaleC } from "@/lib/homo"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Chip, Row } from "./parts"
import "./homo.css"

const S = (v: bigint) => String(v)

export function HomoStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [a, setA] = useState(12)
  const [b, setB] = useState(9)
  const steps: PlayerStep[] = useMemo(() => {
    const { n, n2, lam, mu } = KEY
    const ca = encrypt(KEY, BigInt(a), R_A), cb = encrypt(KEY, BigInt(b), R_B), cs = addC(KEY, ca, cb), cd = scaleC(KEY, ca, 2n)
    const x = powmod(cs, lam, n2)
    return [
      { title: "Make the key", region: "keygen", figure: <ol className="homo-flow"><Row title="n"><Chip kind="open">{S(n)}</Chip></Row><Row title="lam, mu"><Chip kind="key">{S(lam)}</Chip><Chip kind="key">{S(mu)}</Chip></Row></ol>, text: <p>n = 5 × 7 = {S(n)} is public. lam = {S(lam)} and mu = {S(mu)} stay with the owner, and {S(lam)} × {S(mu)} leaves remainder 1 when divided by {S(n)}.</p> },
      { title: `Lock ${a} and ${b}`, region: "encrypt", figure: <ol className="homo-flow"><Row title={`Enc(${a}, r=${R_A})`}><Chip kind="locked">{S(ca)}</Chip></Row><Row title={`Enc(${b}, r=${R_B})`}><Chip kind="locked">{S(cb)}</Chip></Row></ol>, text: <p>Each is (1 + m × {S(n)}) × r^{S(n)} mod {S(n2)}. With a different r the same number gives a different ciphertext. The listing below always uses 12 and 9.</p> },
      { title: "Add without the key", region: "add", figure: <ol className="homo-flow"><Row title="Product"><span className="homo-op num">{S(ca)} × {S(cb)} mod {S(n2)} =</span><Chip kind="locked">{S(cs)}</Chip></Row></ol>, text: <p>Multiplying the two ciphertexts gives {S(cs)}. The code that does this never sees a key.</p> },
      { title: "Multiply by a plain number", region: "scale", figure: <ol className="homo-flow"><Row title="To the power 2"><span className="homo-op num">{S(ca)}^2 mod {S(n2)} =</span><Chip kind="locked">{S(cd)}</Chip></Row><Row title="Opens to"><Chip kind="open">{S(decrypt(KEY, cd))}</Chip></Row></ol>, text: <p>Squaring the ciphertext of {a} doubles what is inside: {a} × 2 = {a * 2}{a * 2 >= 35 ? `, which wraps to ${S(decrypt(KEY, cd))} because this key holds numbers below 35` : ""}.</p> },
      { title: "Open the answer", region: "decrypt", figure: <ol className="homo-flow"><Row title="Raise to lam"><Chip kind="key">{S(x)}</Chip></Row><Row title="L, then mu"><span className="homo-op num">{S(L(x, n))} × {S(mu)} mod {S(n)} =</span><Chip kind="open">{S(decrypt(KEY, cs))}</Chip></Row></ol>, text: <p>The owner opens {S(cs)} and reads {S(decrypt(KEY, cs))}. That is {a} + {b}{a + b >= 35 ? `, wrapped below 35` : ""}.</p> },
    ]
  }, [a, b])
  return (
    <StepPlayer
      label="Paillier with p = 5 and q = 7"
      listings={listings}
      steps={steps}
      checkedLabel="Run here in all five languages: the key, two locked numbers, their locked sum, a doubled number, and a refused r"
      header={
        <div className="homo-ctl">
          <div className="u-field"><label htmlFor={`${uid}-a`}>First number: {a}</label><input id={`${uid}-a`} className="u-range" type="range" min={0} max={34} value={a} onChange={(e) => setA(Number(e.target.value))} /></div>
          <div className="u-field"><label htmlFor={`${uid}-b`}>Second number: {b}</label><input id={`${uid}-b`} className="u-range" type="range" min={0} max={34} value={b} onChange={(e) => setB(Number(e.target.value))} /></div>
          <button type="button" className="u-btn-quiet" onClick={() => { setA(12); setB(9) }}>Reset to 12 and 9</button>
        </div>
      }
    />
  )
}
