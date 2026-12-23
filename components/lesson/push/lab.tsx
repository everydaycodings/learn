"use client"
// Break-it lab: prompt bombing against push approval, and blind guessing of a texted code. Every result comes from lib/push.ts.
import { useState } from "react"
import { BOMB_MAX, MOD, bomb, guessChance } from "@/lib/push"
import "./pu.css"

const fmt = (n: number) => n.toLocaleString("en-US")

function Bombing() {
  const [matching, setMatching] = useState(false)
  const [limit, setLimit] = useState(0)
  const [tapOn, setTapOn] = useState(7)
  const [relay, setRelay] = useState(false)
  const run = bomb({ matching, limit, tapOn, relay })
  return (
    <section className="pu-fig" aria-labelledby="pu-bomb-h">
      <h4 className="pu-lab" id="pu-bomb-h">1. Prompt bombing against alice</h4>
      <div className="pu-ctl">
        <label className="u-toggle"><input type="checkbox" checked={matching} onChange={(e) => setMatching(e.target.checked)} /> Number matching</label>
        <label className="u-toggle"><input type="checkbox" checked={relay} disabled={!matching} onChange={(e) => setRelay(e.target.checked)} /> The attacker runs a fake page, so alice sees the number</label>
      </div>
      <div className="pu-ctl">
        <div className="u-field">
          <label htmlFor="pu-limit">Prompts the server allows before it stops</label>
          <select id="pu-limit" value={limit} onChange={(e) => setLimit(+e.target.value)}>
            <option value={0}>No limit</option>
            <option value={3}>3</option>
            <option value={8}>8</option>
          </select>
        </div>
        <div className="u-field">
          <label htmlFor="pu-lab-tap">Alice taps approve on prompt {tapOn}</label>
          <input id="pu-lab-tap" className="u-range" type="range" min={1} max={BOMB_MAX} value={tapOn} onChange={(e) => setTapOn(+e.target.value)} aria-valuetext={`prompt ${tapOn}`} />
        </div>
      </div>
      <ul className="pu-log">{run.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
      <p className="u-verdict" role="status" aria-live="polite">
        {run.outcome === "in"
          ? `The attacker is signed in as alice, ${run.seconds} seconds and ${run.prompts} prompts in.`
          : run.outcome === "blocked"
            ? `The attacker is stopped after ${run.prompts} prompts. Alice never reached the prompt she would have tapped.`
            : `The attacker is not signed in after ${run.prompts} prompts.`}
      </p>
      <p className="pu-note">
        {matching && !relay && "Alice has no way to know the number, so she can only guess. There are 90 numbers from 10 to 99, so one guess in 90 would pass, and a wrong number ends that prompt."}
        {matching && relay && "A fake page can show alice the real number, because it is logging in to the real site at that moment. Number matching stops a blind tap, not a relay."}
        {!matching && limit > 0 && limit < tapOn && "The limit saved alice here only because she tapped late. Tap on prompt 2 and it does not."}
        {!matching && limit > 0 && limit >= tapOn && "Alice tapped before the limit was reached, so the limit changes nothing for her."}
        {!matching && limit === 0 && "Nothing separates a genuine tap from a tired one."}
      </p>
    </section>
  )
}

function Guessing() {
  const [tries, setTries] = useState(3)
  const [sends, setSends] = useState(3)
  const chance = guessChance(tries, sends)
  return (
    <section className="pu-fig" aria-labelledby="pu-guess-h">
      <h4 className="pu-lab" id="pu-guess-h">2. Guessing a texted code blind</h4>
      <div className="pu-ctl">
        <div className="u-field">
          <label htmlFor="pu-tries">Wrong answers allowed per code</label>
          <select id="pu-tries" value={tries} onChange={(e) => setTries(+e.target.value)}>
            <option value={1}>1</option>
            <option value={3}>3</option>
            <option value={10}>10</option>
            <option value={1000}>1,000</option>
          </select>
        </div>
        <div className="u-field">
          <label htmlFor="pu-sends">Codes the attacker can ask for in an hour: {sends}</label>
          <input id="pu-sends" className="u-range" type="range" min={1} max={20} value={sends} onChange={(e) => setSends(+e.target.value)} aria-valuetext={`${sends} codes`} />
        </div>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">In one hour the attacker has {fmt(tries * sends)} guesses out of {fmt(MOD)}: about {fmt(Math.round(chance * 1e6))} in 1,000,000.</p>
      <p className="pu-note">A fresh code means a fresh set of tries, so the hourly limit on sends is what keeps this small. NIST also says that asking for a new code must not reset the count of failures on the account.</p>
    </section>
  )
}

export function PushLab() {
  return (
    <div className="pu-lab-panel u-panel" style={{ padding: "1rem" }}>
      <Bombing />
      <Guessing />
    </div>
  )
}
