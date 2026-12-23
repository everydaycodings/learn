"use client"
// The thirty days: alice opens her laptop every morning, a thief copied the cookie on day 9. Everything comes from simulate() in lib/remember.ts.
import { useId, useMemo, useState } from "react"
import { COPY_DAY, THIEF_DAYS, simulate } from "@/lib/remember"
import "./rm.css"

const A = { remembered: "session renewed", password: "typed password" } as const
const T = { none: "", in: "THIEF IN", caught: "THIEF CAUGHT", "locked out": "thief refused" } as const

export function RememberCalendar({ full = false }: { full?: boolean }) {
  const uid = useId()
  const [rotate, setRotate] = useState(false)
  const [first, setFirst] = useState(false)
  const cells = useMemo(() => simulate(rotate, first), [rotate, first])
  const inN = cells.filter((c) => c.thief === "in").length
  const pw = cells.filter((c) => c.alice === "password")
  const caught = cells.find((c) => c.thief === "caught")
  const summary = `Alice typed her password on day ${pw.map((c) => c.day).join(" and day ")}. The thief got in ${inN} ${inN === 1 ? "time" : "times"}${caught ? ` and was caught on day ${caught.day}` : ""}.`
  return (
    <section className="rm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Thirty days of a remember cookie, with a thief holding a copy</p>
      <div className="rm-ctl">
        <label className="u-toggle"><input type="checkbox" checked={rotate} onChange={(e) => setRotate(e.target.checked)} /> Swap the secret for a new one every time it is used</label>
        {full && (
          <fieldset className="rm-opts">
            <legend>On day 10 the thief comes back</legend>
            <label className="u-toggle"><input type="radio" name={`${uid}-o`} checked={!first} onChange={() => setFirst(false)} /> after Alice (20:00)</label>
            <label className="u-toggle"><input type="radio" name={`${uid}-o`} checked={first} onChange={() => setFirst(true)} /> before Alice (08:00)</label>
          </fieldset>
        )}
      </div>
      <p className="rm-note">
        Alice logged in on day 0 and ticked Remember me. Each morning at 09:00 her 8-hour session is long over, so her laptop uses the remember cookie. A thief copied that cookie on day {COPY_DAY} and tries it on days {THIEF_DAYS.join(", ")}.
      </p>
      <ol className="rm-days" aria-label="Day by day">
        {cells.map((c) => (
          <li key={c.day} className={`rm-day${c.thief === "in" ? " is-in" : ""}${c.thief === "caught" ? " is-caught" : ""}${c.alice === "password" ? " is-pw" : ""}`}>
            <b>Day {c.day}</b>
            <span className={`rm-a${c.alice === "password" ? " is-pw" : ""}`}>{A[c.alice]}</span>
            {c.thief !== "none" && <span className="rm-t">{T[c.thief]}</span>}
          </li>
        ))}
      </ol>
      <p className="u-verdict" role="status">{summary}</p>
      <p className="u-cap">{rotate
        ? "With swapping on, the copy is one step behind the real cookie. Whoever uses the cookie second shows the server that two people hold it, and that device is revoked."
        : "Without swapping, the copy is as good as the original until the 30 days run out on day 30. Nothing on the server can tell the two apart."}</p>
    </section>
  )
}
