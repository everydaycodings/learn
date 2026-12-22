"use client"
// Level 1 signature figure: type a password, see the sign-up verdict, and watch the stored record being built from it.
import { useDeferredValue, useId, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { ALICE, DEMO_ITER, DEMO_SALTS, ITER, checkNew, makeRecord, oldRule } from "@/lib/login"
import "./login.css"

export function LoginBuilder() {
  const uid = useId()
  const [pw, setPw] = useState(ALICE.password)
  const [saltAt, setSaltAt] = useState(0)
  const slow = useDeferredValue(pw)
  const verdict = checkNew(pw)
  const ok = verdict === "ok"
  const salt = DEMO_SALTS[saltAt % DEMO_SALTS.length]
  const [, algo, cost, saltHex, hash] = ok ? makeRecord(slow, salt, DEMO_ITER).split("$") : ["", "", "", "", ""]
  return (
    <section className="u-panel lg-stack" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Sign up as alice and see the record the site stores</p>
      <div className="lg-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-pw`}>Alice&apos;s new password</label>
          <input id={`${uid}-pw`} type="text" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" spellCheck={false} aria-describedby={`${uid}-v`} />
        </div>
        <button type="button" className="u-btn-quiet" onClick={() => setSaltAt((n) => n + 1)}>New random salt</button>
        <button type="button" className="u-btn-quiet" onClick={() => { setPw(ALICE.password); setSaltAt(0) }}><ArrowCounterClockwise size={16} aria-hidden /> Reset</button>
      </div>
      <p className="u-verdict" id={`${uid}-v`} role="status">
        {ok ? "Accepted: 15 characters or more, and not on the blocklist." : `Refused: ${verdict}.`}
        {" "}<span className="u-cap">An old rule asking for a capital, a digit and a symbol would have said {oldRule(pw) ? "yes" : "no"} to this one.</span>
      </p>
      {ok ? (
        <>
          <ul className="lg-parts" aria-label="The four parts of the stored record">
            <li className="lg-part"><b>Algorithm</b><span className="mono">{algo}</span></li>
            <li className="lg-part"><b>Cost</b><span className="mono">{cost}</span></li>
            <li className="lg-part"><b>Salt (public)</b><span className="mono lg-salt">{saltHex}</span></li>
            <li className="lg-part"><b>Hash</b><span className="mono">{hash}</span></li>
          </ul>
          <p className="u-cap">
            This figure uses a cost of {DEMO_ITER.toLocaleString("en-US")} so it answers as you type. A real site uses {ITER.toLocaleString("en-US")}. The password itself is not in the record.
          </p>
        </>
      ) : (
        <p className="u-cap">No record is made until the password is accepted.</p>
      )}
    </section>
  )
}
