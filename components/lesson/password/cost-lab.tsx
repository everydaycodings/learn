"use client"
// The signature figure: choose how long and how random a password is, how it is stored and what that costs, and watch the cracking time
// and the login time move together. All numbers come from lib/password.ts (guess rates: hashcat benchmark on one RTX 4090).
import { useId, useState } from "react"
import { ALPHABETS, GPU, KINDS, avgSeconds, guessesPerSecond, humanTime, loginMs, loginsPerSecond, searchSpace, type Kind } from "@/lib/password"
import "./pw.css"

const fmt = (n: number) => Math.round(n).toLocaleString("en-US")
const CARDS = [1, 100, 10_000]
const msText = (ms: number) => (ms < 0.1 ? `${ms.toFixed(4)} ms` : ms < 10 ? `${ms.toFixed(1)} ms` : `${Math.round(ms).toLocaleString("en-US")} ms`)

export function CostLab() {
  const uid = useId()
  const [len, setLen] = useState(8)
  const [alpha, setAlpha] = useState<number>(26)
  const [kind, setKind] = useState<Kind>("sha256")
  const [costs, setCosts] = useState<Record<Kind, number>>({ sha256: 1, pbkdf2: 600_000, bcrypt: 10, scrypt: 17 })
  const [cards, setCards] = useState(1)
  const def = KINDS.find((k) => k.id === kind)!
  const cost = costs[kind]
  const rate = guessesPerSecond(kind, cost, cards)
  const secs = avgSeconds(alpha, len, rate)
  const ms = loginMs(kind, cost)
  const space = searchSpace(alpha, len)
  const alphaLabel = ALPHABETS.find((a) => a.size === alpha)!.label

  const verdict =
    secs < 60 ? `A random ${len}-character password of ${alphaLabel} falls in ${humanTime(secs)}. Storing it this way gives it no protection.`
    : secs < 86400 * 30 ? `That password lasts ${humanTime(secs)} against this attacker. A login costs your server ${msText(ms)}.`
    : `That password lasts ${humanTime(secs)} on average, and a login costs your server ${msText(ms)}.`

  return (
    <section className="pw-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Choose a password and a way to store it, and see the cracking time and the login time</p>
      <div className="pw-lab-ctl">
        <div className="pw-slide">
          <label htmlFor={`${uid}-len`}>Password length: {len} characters</label>
          <input id={`${uid}-len`} className="u-range" type="range" min={4} max={20} value={len} onChange={(e) => setLen(+e.target.value)} aria-valuetext={`${len} characters`} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-alpha`}>Characters it is made from</label>
          <select id={`${uid}-alpha`} value={alpha} onChange={(e) => setAlpha(+e.target.value)}>
            {ALPHABETS.map((a) => <option key={a.id} value={a.size}>{a.label} ({a.size})</option>)}
          </select>
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-kind`}>How the site stores it</label>
          <select id={`${uid}-kind`} value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </div>
        <div className="pw-slide">
          <label htmlFor={`${uid}-cost`}>Cost: {kind === "sha256" ? "none to set" : `${fmt(cost)} ${def.cost.unit}`}</label>
          <input
            id={`${uid}-cost`} className="u-range" type="range" min={def.cost.min} max={def.cost.max} step={def.cost.step} value={cost} disabled={kind === "sha256"}
            onChange={(e) => setCosts({ ...costs, [kind]: +e.target.value })} aria-valuetext={`${fmt(cost)} ${def.cost.unit}`}
          />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-cards`}>Graphics cards the attacker owns</label>
          <select id={`${uid}-cards`} value={cards} onChange={(e) => setCards(+e.target.value)}>
            {CARDS.map((c) => <option key={c} value={c}>{fmt(c)}</option>)}
          </select>
        </div>
      </div>

      <div className="u-stats" role="group" aria-label="Cracking time and login time">
        <p><b className="num">{humanTime(secs)}</b><span>to find the password, on average</span></p>
        <p><b className="num">{msText(ms)}</b><span>for your server to check one login</span></p>
        <p><b className="num">{fmt(rate)}</b><span>guesses a second for the attacker</span></p>
      </div>

      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>

      <p className="u-cap pw-assume">
        {len} places with {fmt(alpha)} choices each make {space < 1e15 ? `${fmt(space)} possible passwords` : `a number of possible passwords with ${Math.floor(Math.log10(space)) + 1} digits`}, and on average half of them are tried. Guess rate: hashcat v6.2.6 benchmark on {GPU.name}
        {kind === "pbkdf2" ? ", PBKDF2 scaled from its 1,000-iteration figure" : kind === "bcrypt" ? ", bcrypt scaled from its cost 5 figure" : kind === "scrypt" ? ", scrypt scaled from N = 16,384 and shown as an upper bound for the attacker" : ""}
        . Login time: measured on one core of an Intel Core i5-12450H ({fmt(loginsPerSecond(1, ms))} logins a second per core), and your server will differ. The password is random: a password a person chose is found much sooner.
      </p>
    </section>
  )
}
