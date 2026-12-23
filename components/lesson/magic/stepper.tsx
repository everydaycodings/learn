"use client"
// The listing on the generic step player: make a token, store its hash, confirm it. Edit the token, the browser and the time. Every value comes from lib/magic.ts.
import { useId, useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { ALICE, LinkStore, hashToken } from "@/lib/magic"
import { H1, T1, short } from "./parts"
import "./ml.css"

export function MagicStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [typed, setTyped] = useState(T1)
  const [device, setDevice] = useState("d-4f2a")
  const [now, setNow] = useState(30)
  const steps: PlayerStep[] = useMemo(() => {
    const s = new LinkStore()
    s.request(ALICE, "d-4f2a", T1, 0)
    const v = s.confirm(typed, device, now)
    return [
      {
        title: "Make a token", region: "make",
        figure: <div className="ml-fig"><p className="ml-box ml-box--key"><b>Token</b><span className="mono ml-token">{short(T1, 40)}</span></p><p className="ml-box"><b>Its hash</b><span className="mono ml-hash">{short(H1, 40)}</span></p></div>,
        text: <p>The token is 32 bytes from a secure random generator, written as 64 hex characters. The listing prints the same text every run by using a counter that looks random, and it also makes one real token to show the length. The hash is SHA-256 of the token&apos;s text.</p>,
      },
      {
        title: "Request a link", region: "request",
        figure: (
          <table className="ml-tbl">
            <caption>The table after Alice asks at 0 s</caption>
            <tbody>
              <tr><th scope="row">user</th><td className="mono">{ALICE}</td></tr>
              <tr><th scope="row">hash</th><td className="mono">{short(hashToken(T1), 24)}</td></tr>
              <tr><th scope="row">device</th><td className="mono">d-4f2a</td></tr>
              <tr><th scope="row">expires</th><td>600 s</td></tr>
              <tr><th scope="row">used</th><td>no</td></tr>
            </tbody>
          </table>
        ),
        text: <p>An address with no account gets the same reply and no mail. For a real account the server adds a row and mails the token. If Alice already has three live links, the oldest is removed first.</p>,
      },
      {
        title: "Confirm it", region: "confirm",
        figure: <p className="u-verdict" role="status">{v.ok ? `Signed in as ${v.user}.` : `Refused: ${v.why === "used" ? "already used" : v.why === "device" ? "this is not the browser that asked" : v.why}.`}</p>,
        text: <p>The checks run in this order: is the token known, is it used, has it expired, is it the right browser. Change the token, the browser or the second above and watch the answer change. A wrong browser does not use the link up.</p>,
      },
    ]
  }, [typed, device, now])
  return (
    <StepPlayer
      label="The magic link listing, step by step"
      listings={listings}
      steps={steps}
      checkedLabel="Output compared across all five languages. The SHA-256 code is checked against the standard value for abc, and the TypeScript run against node:crypto."
      header={
        <div className="ml-ctl">
          <div className="u-field">
            <label htmlFor={`${uid}-t`}>The token that arrives (try changing a character)</label>
            <input id={`${uid}-t`} className="mono" value={typed} spellCheck={false} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
          </div>
          <div className="u-field">
            <label htmlFor={`${uid}-d`}>The browser it arrives from</label>
            <select id={`${uid}-d`} value={device} onChange={(e) => setDevice(e.target.value)}>
              <option value="d-4f2a">Alice&apos;s laptop (cookie d-4f2a)</option>
              <option value="d-9b11">Another browser (cookie d-9b11)</option>
            </select>
          </div>
          <div className="u-field">
            <label htmlFor={`${uid}-n`}>Seconds since she asked</label>
            <input id={`${uid}-n`} type="number" min={0} max={2000} value={now} onChange={(e) => setNow(Math.max(0, Number(e.target.value) || 0))} />
          </div>
          <button type="button" className="u-btn-quiet" onClick={() => { setTyped(T1); setDevice("d-4f2a"); setNow(30) }}>Reset</button>
        </div>
      }
    />
  )
}
