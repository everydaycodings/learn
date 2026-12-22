"use client"
// Level 4 break-it lab, run in the real 2048-bit group of RFC 3526 on the button press: one correct use and three wrong ones.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { REAL, extract, challenge, forgeWeak, powMod, prove, publicKey, randomScalar, verify, verifyProof, verifyWeak } from "@/lib/zk"
import "./zk.css"

type Id = "fresh" | "reuse" | "weak" | "range"
const SCENES: { id: Id; name: string; says: string }[] = [
  { id: "fresh", name: "Correct use: a fresh one-time number every time", says: "Pia proves two different messages, each with its own r. An eavesdropper sees both proofs and divides." },
  { id: "reuse", name: "Mistake: the same one-time number for two messages", says: "Pia proves two different messages with one r. An eavesdropper sees both proofs and divides." },
  { id: "weak", name: "Mistake: the challenge hashes only the message", says: "The hash leaves out t and y. Someone with no secret picks any s and works backwards." },
  { id: "range", name: "Mistake: the verifier does not check that s is below q", says: "A proof is seen once. The eavesdropper adds q to s and sends it again." },
]
const hex = (n: bigint) => n.toString(16).slice(0, 16) + "…"
type Result = { good: boolean; stats: [string, string][]; verdict: string }

function run(id: Id): Result {
  const x = randomScalar(REAL)
  const y = publicKey(REAL, x)
  const m1 = "pay Alice"
  const m2 = "pay Bob"
  if (id === "fresh" || id === "reuse") {
    const r1 = randomScalar(REAL)
    const r2 = id === "reuse" ? r1 : randomScalar(REAL)
    const p1 = prove(REAL, x, m1, r1)
    const p2 = prove(REAL, x, m2, r2)
    const got = extract(REAL, challenge(REAL, y, p1.t, m1), p1.s, challenge(REAL, y, p2.t, m2), p2.s)
    const hit = got === x
    return {
      good: !hit,
      stats: [[hex(x), "the secret, first 16 hex digits"], [hex(got), "what the eavesdropper computed"], [hit ? "equal" : "different", "secret and result"]],
      verdict: hit
        ? "The eavesdropper divides two numbers and holds the secret. One division, no search, even at 2048 bits."
        : "The division gives a number with no link to the secret. Each r hides its own response.",
    }
  }
  if (id === "weak") {
    const forged = forgeWeak(REAL, y, "send all", randomScalar(REAL))
    const weak = verifyWeak(REAL, y, forged, "send all")
    const real = verifyProof(REAL, y, forged, "send all")
    return {
      good: false,
      stats: [["no", "secret used by the forger"], [weak.ok ? "accepted" : "refused", "by the weak verifier"], [real.ok ? "accepted" : "refused", "by the correct verifier"]],
      verdict: "The forger fixed s first and then made t to fit, as the simulator does. Because t was not hashed, the challenge did not change. This is the pattern behind the Frozen Heart bugs.",
    }
  }
  const proof = prove(REAL, x, m1, randomScalar(REAL))
  const moved = proof.s + REAL.q
  const equation = powMod(REAL.g, moved, REAL.p) === powMod(REAL.g, proof.s, REAL.p)
  const checked = verify(REAL, y, proof.t, challenge(REAL, y, proof.t, m1), moved)
  return {
    good: false,
    stats: [[equation ? "holds" : "fails", "g^(s+q) = g^s"], [equation ? "accepted" : "refused", "without the range check"], [checked.ok ? "accepted" : "refused", "with the range check"]],
    verdict: "Adding q to s changes nothing on the clock, so the equation still holds. The range check turns a second valid-looking proof into a refused one, so proofs cannot be copied with small changes.",
  }
}

export function BreakLab() {
  const uid = useId()
  const [id, setId] = useState<Id>("fresh")
  const [res, setRes] = useState<Result | null>(null)
  const scene = SCENES.find((s) => s.id === id)!
  return (
    <section className="zk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Four ways to use a Schnorr proof, one correct and three wrong, run in the 2048-bit group</p>
      <fieldset className="zk-opts">
        <legend>What happens</legend>
        {SCENES.map((s) => (
          <label key={s.id} className="u-toggle"><input type="radio" name={`${uid}-s`} checked={id === s.id} onChange={() => { setId(s.id); setRes(null) }} /> {s.name}</label>
        ))}
      </fieldset>
      <p className="u-cap">{scene.says}</p>
      <div className="zk-btns"><button type="button" className="u-btn" onClick={() => setRes(run(id))}>Run it with a new secret</button></div>
      <div role="status">
        {res ? (
          <>
            <div className="u-stats">{res.stats.map(([big, small]) => <p key={small}><b className="zk-val">{big}</b><span>{small}</span></p>)}</div>
            <p className="zk-res" style={{ marginTop: "0.75rem" }}>
              {res.good ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
              <span><b>{res.good ? "Safe." : "Broken."}</b> {res.verdict}</span>
            </p>
          </>
        ) : <p className="u-cap">Press the button. Each run draws a new secret from the operating system&apos;s random numbers.</p>}
      </div>
    </section>
  )
}
