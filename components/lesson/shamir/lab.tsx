"use client"
// Break-it lab: six ways a correct scheme is used wrongly, each run on the running example with a measured result.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { COEFS, INT_SHARES, K, P, SECRET, SHARES, auditShares, breakWithCommitment, evaluate, integerCandidates, possibleSecrets, reuseLeak, toyCommit, combine } from "@/lib/shamir"
import { NAMES } from "./data"
import "./shm.css"

type Id = "two" | "whole" | "hash" | "reuse" | "zero" | "wrong"
const SCENES: { id: Id; name: string; says: string }[] = [
  { id: "two", name: "Correct use: two people meet", says: "Ana and Ben pool their two shares and try every secret." },
  { id: "whole", name: "Mistake: whole numbers, no clock", says: "The dealer works in ordinary numbers. Ana and Ben pool their two shares." },
  { id: "hash", name: "Mistake: a hash of a share is published", says: "Ana and Ben hold shares 1 and 2. The dealer also published a hash of Cy's share, so Cy can check it later." },
  { id: "reuse", name: "Mistake: the same random numbers for two secrets", says: "The dealer splits 1234 and then 777 with the same two random numbers. Ana holds her share from each." },
  { id: "zero", name: "Mistake: a share at x = 0", says: "The dealer hands someone the point (0, y), as if it were another share." },
  { id: "wrong", name: "A share is wrong", says: "Cy's share was changed by 1 on its way back. Five people meet." },
]

function useScene(id: Id, bad: number) {
  switch (id) {
    case "two": {
      const n = possibleSecrets(SHARES.slice(0, 2), P)
      return { good: true, stats: [[`${n} of ${P}`, "secrets still possible"], ["0", "secrets ruled out"], ["1 in " + P, "chance for each guess"]], verdict: "Nothing is learned. Every secret fits, each by exactly one curve, so each is equally likely." }
    }
    case "whole": {
      const c = integerCandidates(INT_SHARES[0].y, INT_SHARES[1].y, P)
      return { good: false, stats: [[`${c.length} of ${P}`, "secrets still possible"], [String(c[0]), "smallest left"], [String(c[c.length - 1]), "largest left"]], verdict: `Two shares rule out ${P - c.length} secrets. With no clock the numbers grow with the secret, and the attacker narrows it to a stretch of ${c.length}.` }
    }
    case "hash": {
      const found = breakWithCommitment(SHARES.slice(0, 2), { x: 3, commit: toyCommit(SHARES[2]) }, P)
      return { good: false, stats: [[found ? String(found.secret) : "none", "secret found"], [found ? String(found.tries) : "-", "guesses tried"], [`${P}`, "guesses at most"]], verdict: "For each guess, the attacker works out the share Cy would hold and hashes it. The match gives the secret away. With 2087 possible secrets that is instant. With a 32-byte random key it is out of reach, but the guarantee is now computational, not perfect." }
    }
    case "reuse": {
      const r = reuseLeak(SECRET, 777, COEFS, 1, P)
      return { good: false, stats: [[String(r.y1), "Ana's share of 1234"], [String(r.y2), "Ana's share of 777"], [String(r.difference), "their difference"]], verdict: `${r.y1} − ${r.y2} is ${r.difference} on the clock, and 1234 − 777 is ${r.realDifference}. One share from each split gives away the difference of the secrets. Learn one secret and you have the other.` }
    }
    case "zero": {
      const y = evaluate([SECRET, ...COEFS], 0, P)
      return { good: false, stats: [["0", "x of this share"], [String(y), "its y"], [String(SECRET), "the secret"]], verdict: `The curve at x = 0 is the secret, so the share (0, ${y}) is the secret. Shares start at x = 1, and a rebuild must refuse x = 0.` }
    }
    case "wrong": {
      const shares = SHARES.map((s, i) => (i === bad ? { ...s, y: (s.y + 1) % P } : s))
      const a = auditShares(shares, K, P)
      const first = combine(shares.slice(0, 3), K, P)
      const withBad = a.groups.filter((g) => g.xs.includes(bad + 1))
      return { good: false, stats: [[String(first), `Ana, Ben, Cy${bad < 3 ? " (with the wrong share)" : ""} rebuild`], [`${a.hits} of ${a.groups.length}`, `groups give ${a.best}`], [NAMES[a.bad[0] - 1] ?? "?", "the odd one out"]], verdict: `Every group that includes ${NAMES[bad]} gives a different answer (${withBad.length} of ${a.groups.length} groups). The ${a.hits} that do not include ${NAMES[bad]} agree on ${a.best}. With more than three shares you can find the bad one. With exactly three you cannot even tell.` }
    }
  }
}

export function BreakLab() {
  const uid = useId()
  const [id, setId] = useState<Id>("two")
  const [bad, setBad] = useState(2)
  const scene = SCENES.find((s) => s.id === id)!
  const r = useScene(id, bad)
  return (
    <section className="shm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Six ways to use secret sharing, one correct and five wrong</p>
      <fieldset className="shm-opts">
        <legend>What happens</legend>
        {SCENES.map((s) => (
          <label key={s.id} className="u-toggle"><input type="radio" name={`${uid}-s`} checked={id === s.id} onChange={() => setId(s.id)} /> {s.name}</label>
        ))}
      </fieldset>
      {id === "wrong" && (
        <div className="u-field">
          <label htmlFor={`${uid}-b`}>Whose share is wrong</label>
          <select id={`${uid}-b`} value={bad} onChange={(e) => setBad(+e.target.value)}>{NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}</select>
        </div>
      )}
      <p className="u-cap">{scene.says}</p>
      <div className="u-stats">{r.stats.map(([big, small]) => <p key={small}><b>{big}</b><span>{small}</span></p>)}</div>
      <p className="shm-res" role="status">
        {r.good ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span><b>{r.good ? "Safe." : "Broken."}</b> {r.verdict}</span>
      </p>
    </section>
  )
}
