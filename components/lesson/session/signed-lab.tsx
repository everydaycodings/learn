"use client"
// Level 2 lab: a signed cookie. Change what it says, move the clock, and see what the server accepts. Verdicts come from lib/session.ts.
import { useId, useState } from "react"
import { signCookie, verifyWhy } from "@/lib/session"
import "./session.css"

const EXP = 28800
const GOOD = signCookie("alice", EXP)
const WORDS: Record<string, string> = {
  ok: "Accepted: the tag fits and the cookie has not expired.",
  tampered: "Refused: the tag does not fit what the cookie now says.",
  expired: "Refused: the tag fits, but the expiry time has passed.",
  malformed: "Refused: the cookie is not in the shape user.expiry.tag.",
}

export function SignedLab() {
  const uid = useId()
  const [value, setValue] = useState(GOOD)
  const [now, setNow] = useState(100)
  const r = verifyWhy(value, now)
  const parts = value.split(".")
  const orig = GOOD.split(".")
  return (
    <section className="ss-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A signed cookie</p>
      <p className="ss-sig mono" aria-label="The cookie in three parts">
        {parts.map((p, i) => <span key={i} className={orig[i] !== p ? "is-changed" : ""}>{i === 2 ? p.slice(0, 12) + "…" : p}</span>)}
      </p>
      <p className="ss-note">The three parts are the user, the expiry time in seconds, and the tag (shown as its first 12 of 64 characters). A part with a thick outline was changed.</p>
      <div className="ss-btns">
        <button type="button" className="u-btn-quiet" onClick={() => setValue(GOOD.replace("alice", "bob"))}>Change alice to bob</button>
        <button type="button" className="u-btn-quiet" onClick={() => setValue(GOOD.replace(`.${EXP}.`, ".99999."))}>Move the expiry later</button>
        <button type="button" className="u-btn-quiet" onClick={() => setValue(GOOD)}>Put it back</button>
      </div>
      <div className="u-field">
        <label htmlFor={`${uid}-t`}>Server clock now: {now} s (the cookie expires at {EXP} s)</label>
        <input id={`${uid}-t`} type="range" className="u-range" min={0} max={40000} step={100} value={now} onChange={(e) => setNow(+e.target.value)} />
      </div>
      <p className="u-verdict" role="status">{WORDS[r.why]}{r.user ? ` You are ${r.user}.` : ""}</p>
      <p className="ss-note">There is no button for logging out. A signed cookie that is still inside its expiry is accepted anywhere the key is, and nothing on the server can say no.</p>
    </section>
  )
}
