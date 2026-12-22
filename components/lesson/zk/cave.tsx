"use client"
// Two hands-on figures for level 1: the cave game (you are Vic) and the one-way clock (the maths lock).
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { POWERS, g, p, q } from "./data"
import "./zk.css"

type Side = "left" | "right"
type Round = { call: Side; ok: boolean }

function Cave({ asked }: { asked: Side | null }) {
  return (
    <svg className="zk-cave-art" viewBox="0 0 320 190" role="img" aria-label={`A cave shaped like a ring. The entrance is at the bottom and splits into a left tunnel and a right tunnel. They meet behind a locked door at the top.${asked ? ` You have called ${asked}.` : ""}`}>
      <path d="M160 178 V150 C160 150 60 140 50 90 C44 50 80 24 120 24 H140" />
      <path d="M160 150 C160 150 260 140 270 90 C276 50 240 24 200 24 H180" />
      <rect className="zk-door" x="140" y="10" width="40" height="28" rx="4" />
      <text x="160" y="28" textAnchor="middle">door</text>
      <text x="160" y="186" textAnchor="middle">entrance</text>
      <text x="22" y="96">left</text>
      <text x="282" y="96">right</text>
      {asked && <circle className="zk-pia" cx={asked === "left" ? 62 : 258} cy="72" r="9" />}
    </svg>
  )
}

export function CaveGame() {
  const uid = useId()
  const [knows, setKnows] = useState(false)
  const [rounds, setRounds] = useState<Round[]>([])
  const caught = rounds.some((r) => !r.ok)
  const passed = rounds.filter((r) => r.ok).length
  const last = rounds[rounds.length - 1]

  const call = (side: Side) => {
    if (caught) return
    // Pia walks in on a random side, which Vic cannot see. With the word she can always come out on the called side.
    const entered: Side = Math.random() < 0.5 ? "left" : "right"
    setRounds((rs) => [...rs, { call: side, ok: knows || entered === side }])
  }
  const reset = () => setRounds([])
  const odds = 2 ** Math.min(passed, 20)

  return (
    <section className="zk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>The cave game: you are Vic and call out which tunnel Pia must come back by</p>
      <div className="zk-cave"><Cave asked={last ? last.call : null} /></div>
        <label className="u-toggle">
          <input type="checkbox" checked={knows} onChange={(e) => { setKnows(e.target.checked); reset() }} /> Pia really knows the magic word (turn off to make her a bluffer)
        </label>
      <div className="zk-btns">
        <button type="button" className="u-btn" onClick={() => call("left")} disabled={caught}>Call: come out on the left</button>
        <button type="button" className="u-btn" onClick={() => call("right")} disabled={caught}>Call: come out on the right</button>
        <button type="button" className="u-btn u-btn-quiet" onClick={reset}>Start again</button>
      </div>
      <ol className="zk-log" aria-label="Rounds so far">
        {rounds.map((r, i) => (
          <li key={i}>You called {r.call}. {r.ok ? `Pia came out on the ${r.call} side.` : "Pia could not come out there. She walked in on the other side and the door was shut to her."}</li>
        ))}
      </ol>
      <p className="zk-res" role="status">
        {caught ? <XCircle size={20} weight="fill" aria-hidden /> : <CheckCircle size={20} weight="fill" aria-hidden />}
        <span>
          {rounds.length === 0 && "Pia has gone in. Call a side."}
          {rounds.length > 0 && caught && <><b>Caught after {rounds.length} {rounds.length === 1 ? "round" : "rounds"}.</b> Pia does not know the word.</>}
          {rounds.length > 0 && !caught && <><b>{passed} {passed === 1 ? "round" : "rounds"} passed.</b> {knows ? "She knows the word, so she always passes." : `A bluffer gets through ${passed === 1 ? "one round" : `${passed} rounds in a row`} with chance 1 in ${odds.toLocaleString("en-US")}.`}</>}
        </span>
      </p>
    </section>
  )
}

export function PowerClock() {
  const uid = useId()
  const [e, setE] = useState(7)
  return (
    <section className="zk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>The one-way clock: pick an exponent and see its power</p>
      <div className="u-field">
        <label htmlFor={`${uid}-e`}>Secret number x: <span className="num">{e}</span></label>
        <input id={`${uid}-e`} className="u-range" type="range" min={0} max={q - 1} value={e} onChange={(ev) => setE(+ev.target.value)} aria-valuetext={`x is ${e}, so ${g} multiplied ${e} times gives ${POWERS[e]}`} />
      </div>
      <ul className="zk-ring" aria-label={`The ${q} powers of ${g} on a ${p}-hour clock`}>
        {POWERS.map((v, i) => (
          <li key={i} className={i === e ? "is-on" : ""}><small>x = {i}</small><b>{v}</b></li>
        ))}
      </ul>
      <p className="u-cap" role="status">
        Forward: {g} multiplied by itself {e} times, on a clock with {p} hours, ends on <b>{POWERS[e]}</b>. Backward: to find x from {POWERS[e]}, you scan the row above from the left and stop at the first match, after {e + 1} {e === 0 ? "look" : "looks"}.
      </p>
    </section>
  )
}
