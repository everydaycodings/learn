"use client"
// Break-it lab: a real-time phishing relay, a replayed code, and a guessing run against a limit. Every result comes from lib/totp.ts.
import { useState } from "react"
import { ALICE_KEY, NOW, bruteForce, chanceAfter, relay, relayDeadline, timeStep, totp, verify } from "@/lib/totp"
import { Code } from "./parts"
import "./tp.css"

const fmt = (n: number) => n.toLocaleString("en-US")

function Relay() {
  const [mode, setMode] = useState<"totp" | "passkey">("totp")
  const [delay, setDelay] = useState(12)
  const [strict, setStrict] = useState(false)
  const win = strict ? 0 : 1
  const r = relay(mode, delay, win)
  return (
    <section className="tp-fig" aria-labelledby="tp-relay-h">
      <h4 className="tp-lab" id="tp-relay-h">1. A phishing page relays alice&apos;s code</h4>
      <div className="tp-seg" role="group" aria-label="Second factor alice uses">
        <button type="button" className="u-btn-quiet" aria-pressed={mode === "totp"} onClick={() => setMode("totp")}>Authenticator code</button>
        <button type="button" className="u-btn-quiet" aria-pressed={mode === "passkey"} onClick={() => setMode("passkey")}>Passkey on a security key</button>
      </div>
      <div className="tp-ctl">
        <div className="u-field">
          <label htmlFor="tp-delay">The attacker forwards it after: {delay} s</label>
          <input id="tp-delay" className="u-range" type="range" min={0} max={90} value={delay} disabled={mode === "passkey"} onChange={(e) => setDelay(+e.target.value)} aria-valuetext={`${delay} seconds`} />
        </div>
        <label className="u-toggle"><input type="checkbox" checked={strict} disabled={mode === "passkey"} onChange={(e) => setStrict(e.target.checked)} /> Server accepts only the current step</label>
      </div>
      <ul className="tp-log">{r.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
      <p className="u-verdict" role="status" aria-live="polite">
        {r.inside ? "The attacker is signed in as alice." : mode === "passkey" ? "The attacker is not signed in: the key signs only for the real site." : "The attacker is not signed in: the code was too old."}
      </p>
      {mode === "totp" ? (
        <p className="tp-note">Alice typed her code 20 seconds into a step. With this window the relay works for {relayDeadline(win)} seconds after she types. In that time a person or a program can forward it.</p>
      ) : (
        <p className="tp-note">A model, not a full passkey run: the signed answer includes the site name, and example.com checks it. The passkeys lesson runs the real thing.</p>
      )}
    </section>
  )
}

function Replay() {
  const [last, setLast] = useState(-1)
  const [log, setLog] = useState<string[]>([])
  const code = totp(ALICE_KEY, NOW)
  const submit = () => {
    const v = verify(ALICE_KEY, code, NOW, last)
    if (v.result === "accepted") setLast(v.step)
    setLog((l) => [...l, `Submit ${code}: ${v.result}${v.step >= 0 ? ` (step ${v.step})` : ""}`])
  }
  return (
    <section className="tp-fig" aria-labelledby="tp-replay-h">
      <h4 className="tp-lab" id="tp-replay-h">2. The same code, twice</h4>
      <Code code={code} />
      <div className="tp-seg">
        <button type="button" className="u-btn" onClick={submit}>Submit this code</button>
        <button type="button" className="u-btn-quiet" onClick={() => { setLast(-1); setLog([]) }}>Reset</button>
      </div>
      <ul className="tp-log" role="status" aria-live="polite">{log.length ? log.map((l, i) => <li key={i}>{l}</li>) : <li>Nothing submitted yet. The server&apos;s clock is in step {timeStep(NOW)}.</li>}</ul>
    </section>
  )
}

function Guess() {
  const [limit, setLimit] = useState(5)
  const [run, setRun] = useState<ReturnType<typeof bruteForce> | null>(null)
  return (
    <section className="tp-fig" aria-labelledby="tp-guess-h">
      <h4 className="tp-lab" id="tp-guess-h">3. Guessing six digits</h4>
      <div className="tp-ctl">
        <div className="u-field">
          <label htmlFor="tp-limit">The account locks after this many wrong codes</label>
          <select id="tp-limit" value={limit} onChange={(e) => { setLimit(+e.target.value); setRun(null) }}>
            <option value={0}>No limit</option>
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={100}>100</option>
          </select>
        </div>
        <button type="button" className="u-btn" onClick={() => setRun(bruteForce(ALICE_KEY, NOW, limit))}>Run the attack</button>
      </div>
      <p className="tp-note">The attacker already has alice&apos;s password and counts up from 000000.</p>
      <p className="u-verdict" role="status" aria-live="polite">
        {run === null
          ? "Press the button to run it."
          : run.success
            ? `Got in after ${fmt(run.attempts)} guesses, about ${fmt(Math.round(run.attempts / 10))} seconds at 10 a second. This run was lucky: three codes are valid among a million, so on average it takes about 250,000 guesses.`
            : `Locked after ${run.attempts} wrong guesses. The chance that those guesses hit was ${fmt(Math.round(chanceAfter(run.attempts) * 1e6))} in 1,000,000.`}
      </p>
    </section>
  )
}

export function MfaLab() {
  return (
    <div className="tp-lab-panel u-panel">
      <Relay />
      <Replay />
      <Guess />
    </div>
  )
}
