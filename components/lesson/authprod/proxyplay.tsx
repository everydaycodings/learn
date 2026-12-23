"use client"
// Level 1 hands-on: the attacker writes the left end of X-Forwarded-For. Who do we think they are?
import { useId, useState } from "react"
import { ATTACKER, PROXY, TRUSTED, clientIp, guessesThrough } from "@/lib/authprod"
import "./ad.css"

export function ProxyPlay() {
  const uid = useId()
  const [forged, setForged] = useState("198.51.100.9")
  const [rule, setRule] = useState<"anyone" | "proxy">("anyone")
  const header = `${forged}, ${ATTACKER}`
  const seen = rule === "anyone" ? forged.trim() || "(nothing)" : clientIp(header, PROXY, TRUSTED)
  const hops = header.split(",").map((h) => h.trim())
  return (
    <section className="ad-panel u-panel" aria-labelledby={`${uid}-h`}>
      <fieldset className="ad-opts">
        <legend id={`${uid}-h`}>Which address does the app believe?</legend>
        <label className="u-toggle"><input type="radio" name={`${uid}-rule`} checked={rule === "anyone"} onChange={() => setRule("anyone")} /> Believe the header from anyone</label>
        <label className="u-toggle"><input type="radio" name={`${uid}-rule`} checked={rule === "proxy"} onChange={() => setRule("proxy")} /> Believe it only from our proxy, read from the right</label>
      </fieldset>
      <div className="u-field">
        <label htmlFor={`${uid}-f`}>What the attacker writes at the left of the header</label>
        <input id={`${uid}-f`} className="mono" value={forged} onChange={(e) => setForged(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="ad-row3">
        <div className="ad-box"><h4>1. The attacker connects</h4><p>From {ATTACKER}, with the header they wrote.</p></div>
        <div className="ad-box"><h4>2. Our proxy adds</h4><p>The address it saw on the wire, at the right. The header is now:</p>
          <ol className="ad-chain" aria-label="The header, left to right">{hops.map((h, i) => <li key={i} className={h === seen ? "is-pick" : undefined}>{h}</li>)}</ol></div>
        <div className="ad-box is-key"><h4>3. The app decides</h4><p>The person is at <b className="mono">{seen}</b>.</p></div>
      </div>
      <p className="u-verdict" role="status">
        {rule === "anyone"
          ? `Change the forged address and the app counts a new person each time. Fourteen wrong guesses: ${guessesThrough("anyone", 14)} reach the password check.`
          : `Whatever the attacker writes, the app reads ${seen}. Fourteen wrong guesses: ${guessesThrough("proxy", 14)} reach the password check, then each waits.`}
      </p>
    </section>
  )
}
