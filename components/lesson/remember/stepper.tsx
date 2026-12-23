"use client"
// The remember listing on the generic step player: issue, redeem, and what happens to a copy, with a gap you can change.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { DAY, GRACE, LIFETIME, Store, USER, hashValidator, short } from "@/lib/remember"
import "./rm.css"

export function RememberStepper({ listings }: { listings: CodeListing[] }) {
  const [gap, setGap] = useState(3)
  const steps: PlayerStep[] = useMemo(() => {
    const s = new Store()
    const c0 = s.issue(USER, "laptop", 0)
    const [sel, v0] = c0.split(":")
    const h0 = s.rows.get(sel)!.hash
    const r1 = s.redeem(c0, DAY)
    const h1 = s.rows.get(sel)!.hash
    const again = s.redeem(c0, DAY + gap)
    return [
      {
        title: "Issue the cookie", region: "issue",
        figure: (
          <div className="rm-fig">
            <p className="rm-box rm-box--key"><b>Cookie</b><span className="mono">{c0}</span></p>
            <p className="rm-box"><b>Row in the table</b><span className="mono">{sel} · {USER} · {short(h0)} · expires {LIFETIME}</span></p>
          </div>
        ),
        text: <p>The selector is 6 random bytes (12 hex characters) and the validator is 32 random bytes (64 hex characters, 256 bits). The table gets the selector, the user and the SHA-256 hash of the validator: {short(hashValidator(v0))}. Real code draws the bytes from a secure random generator; here they are fixed so every run prints the same cookie.</p>,
      },
      {
        title: "Redeem a good cookie", region: "redeem",
        figure: (
          <div className="rm-fig">
            <p className="rm-box rm-box--key"><b>Came in on day 1</b><span className="mono">{c0}</span></p>
            <p className="rm-box rm-box--key"><b>Goes back out</b><span className="mono">{r1.cookie}</span></p>
            <p className="rm-box"><b>Row now holds</b><span className="mono">{short(h1)} (was {short(h0)})</span></p>
          </div>
        ),
        text: <p>Shape, selector, hash compare, expiry: all four pass. The validator is replaced, the hash in the row is replaced, and the old hash is kept as <code>prev</code> for {GRACE} seconds. The expiry is not touched: rotating never gives the cookie a longer life.</p>,
      },
      {
        title: "The old cookie comes back", region: "redeem",
        figure: (
          <div className="rm-fig">
            <div className="rm-bar" role="img" aria-label={`A bar of ${GRACE} seconds with a mark at ${Math.min(gap, GRACE)}`}>
              <span style={{ left: 0, width: `${Math.min(100, (gap / GRACE) * 100)}%` }} />
              <i style={{ left: `${Math.min(100, (gap / GRACE) * 100)}%` }} />
            </div>
            <p className="u-cap">{gap} s after the swap. Grace {GRACE} s.</p>
            <p className={`rm-box${again.why === "theft" ? " rm-box--lock" : ""}`}><b>Verdict for the old cookie</b><span>{again.why === "race" ? "race: let in once, no new cookie" : "theft: the row is deleted and every cookie of this device stops working"}</span></p>
          </div>
        ),
        text: <p>The selector is known but the validator does not match the current hash. If it matches the one just replaced and the swap was at most {GRACE} seconds ago, it is a second tab: let it in, hand out nothing. Anything else is a copy or an invented value, so the row goes. Use the slider to move the gap.</p>,
      },
    ]
  }, [gap])
  return (
    <StepPlayer
      label="Issue and redeem a remember cookie"
      listings={listings}
      steps={steps}
      checkedLabel="Ran in Python, TypeScript, Go, Rust and C with the same output, including SHA-256 of fixed values. The selector and validator sizes follow the Paragon Initiative design."
      header={
        <div className="u-field">
          <label htmlFor="rm-gap">Seconds between the swap and the old cookie coming back: {gap}</label>
          <input id="rm-gap" type="range" className="u-range" min={0} max={60} step={1} value={gap} onChange={(e) => setGap(+e.target.value)} />
        </div>
      }
    />
  )
}
