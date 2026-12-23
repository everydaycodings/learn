"use client"
// The csrf-token listing on the generic step player: issue a token, check it, sign a double-submit token, check that. The submitted token can be changed.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { BOB_SID, KEY, SID, TokenStore, checkSigned, demoToken, signToken, tagOf } from "@/lib/csrf"
import "./cf.css"

const CHOICES = ["alice's own token", "no token", "an empty string", "bob's token", "one character changed"] as const

export function TokenStepper({ listings }: { listings: CodeListing[] }) {
  const [pick, setPick] = useState(0)
  const steps: PlayerStep[] = useMemo(() => {
    const s = new TokenStore()
    const alice = s.issue(SID), bob = s.issue(BOB_SID)
    const sent: (string | null)[] = [alice, null, "", bob, "g" + alice.slice(1)]
    const v = s.check(SID, sent[pick])
    const rand = demoToken(7)
    const signed = signToken(KEY, SID, rand)
    const cases: [string, string, string][] = [
      ["alice's own", signed, signed],
      ["bob's session", signed, signed],
      ["planted cookie", "planted", "planted"],
      ["field changed", signed, signed.slice(0, -1) + "0"],
    ]
    const verdicts = cases.map(([name, c, f], i) => ({ name, ...checkSigned(KEY, i === 1 ? BOB_SID : SID, c, f) }))
    return [
      {
        title: "Issue a token per session", region: "issue",
        figure: (
          <div className="cf-fig">
            <p className="cf-box cf-box--key"><b>alice&apos;s token</b><span className="mono">{alice}</span></p>
            <p className="cf-box cf-box--key"><b>bob&apos;s token</b><span className="mono">{bob}</span></p>
            <p className="u-cap">One token for each session. The same call again gives the same token.</p>
          </div>
        ),
        text: <p>16 random bytes, 32 hex characters, kept next to the session on the server. This listing counts up so every run prints the same text; a real server draws the bytes from the operating system&apos;s generator. It goes into every form the server renders.</p>,
      },
      {
        title: "Check what came back", region: "check",
        figure: (
          <div className="cf-fig">
            <p className="u-verdict" role="status">Submitted: {CHOICES[pick]}. The server says: {v.ok ? "accepted" : "refused"} ({v.why}).</p>
            <p className="u-cap">Pick another token under the player.</p>
          </div>
        ),
        text: <p>Missing and empty are refused first, because two empty strings are equal. Then the comparison runs through every character and does not stop at the first difference, so how long the answer takes says nothing about how close a guess was.</p>,
      },
      {
        title: "Sign a token, with no table", region: "sign",
        figure: (
          <div className="cf-fig">
            <p className="cf-box"><b>random part</b><span className="mono">{rand}</span></p>
            <p className="cf-box cf-box--key"><b>HMAC over session id and random part</b><span className="mono">{tagOf(KEY, SID, rand)}</span></p>
            <p className="u-cap">The token is the two joined by a dot.</p>
          </div>
        ),
        text: <p>The server stores nothing. It keeps one secret key, and it can recompute the tag whenever a token comes back. Binding the tag to the session id means a token made for bob does not fit alice.</p>,
      },
      {
        title: "Check the signed token", region: "verify-signed",
        figure: (
          <table className="cf-tbl">
            <caption>Four requests, alice&apos;s session</caption>
            <tbody>
              {verdicts.map((x) => <tr key={x.name}><th scope="row">{x.name}</th><td>{x.ok ? "accepted" : "refused"}: {x.why}</td></tr>)}
            </tbody>
          </table>
        ),
        text: <p>Three tests, in order. The cookie and the field must be the same text. The shape must be a random part and a tag. The tag must be the one the server computes for this session. A cookie planted by an attacker passes the first and fails the other two.</p>,
      },
    ]
  }, [pick])
  const header = (
    <div className="u-field">
      <label htmlFor="cf-pick">What the form sends back</label>
      <select id="cf-pick" value={pick} onChange={(e) => setPick(+e.target.value)}>
        {CHOICES.map((c, i) => <option key={c} value={i}>{c}</option>)}
      </select>
    </div>
  )
  return <StepPlayer label="Per-session tokens step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here in all five languages with the same output: issue, check, sign and check signed tokens, including refusals; HMAC-SHA-256 itself is checked against RFC 4231" />
}
