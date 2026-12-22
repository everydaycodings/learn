"use client"
// Level 1 figure: drag the time and the phone's clock error. The server's window is drawn beside it.
import { useState } from "react"
import { ALICE_KEY, NOW, PERIOD, timeStep, totp, verify } from "@/lib/totp"
import { Code, Window } from "./parts"
import "./tp.css"

const START = NOW - 20 // the start of step 56666666

export function ClockFigure() {
  const [sec, setSec] = useState(20) // seconds after START
  const [err, setErr] = useState(0) // phone clock minus server clock
  const server = START + sec
  const phone = server + err
  const code = totp(ALICE_KEY, phone)
  const v = verify(ALICE_KEY, code, server, -1)
  const sstep = timeStep(server)
  const pstep = timeStep(phone)
  const text = `Server clock: step ${sstep}. Phone clock: step ${pstep}, code ${code}. ${v.result === "accepted" ? "The server accepts it." : "The server refuses it."}`
  return (
    <div className="tp-fig u-panel">
      <div className="tp-two">
        <div className="u-field">
          <label htmlFor="tp-sec">Seconds since step {timeStep(START)} began: {sec}</label>
          <input id="tp-sec" className="u-range" type="range" min={0} max={119} value={sec} onChange={(e) => setSec(+e.target.value)} aria-valuetext={`${sec} seconds`} />
        </div>
        <div className="u-field">
          <label htmlFor="tp-err">Phone clock is off by: {err > 0 ? `+${err}` : err} s</label>
          <input id="tp-err" className="u-range" type="range" min={-90} max={90} step={5} value={err} onChange={(e) => setErr(+e.target.value)} aria-valuetext={`${err} seconds`} />
        </div>
      </div>
      <div className="tp-two">
        <div className="tp-box">
          <h4>Alice&apos;s phone shows</h4>
          <Code code={code} />
          <p className="tp-note num">Step {pstep} (phone time {phone - START} s)</p>
        </div>
        <div className="tp-box">
          <h4>example.com accepts one step either side</h4>
          <Window serverStep={sstep} phoneStep={pstep} />
        </div>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">{text}</p>
      <button type="button" className="u-btn-quiet" onClick={() => { setSec(20); setErr(0) }}>Reset</button>
      <p className="tp-note">Each step lasts {PERIOD} seconds. The slider moves the real clock; the second slider makes the phone run fast or slow.</p>
    </div>
  )
}
