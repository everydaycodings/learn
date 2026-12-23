"use client"
// The two listings on the generic step player: the range check, and the sign-up screen around it.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { action, contextWords, countIn, localHit, localKeys, rowsToBody, sampleRows, screen, sha1Hex, splitHash, MAX_LEN, MIN_LEN } from "@/lib/breach"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { HashSplit, Reply } from "./parts"
import "./bp.css"

const fmt = (n: number) => n.toLocaleString("en-US")

export function RangeStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [pw, setPw] = useState("password")
  const steps: PlayerStep[] = useMemo(() => {
    const h = sha1Hex(pw)
    const { prefix, suffix } = splitHash(h)
    const rows = sampleRows(prefix)
    const n = countIn(rowsToBody(rows), suffix)
    return [
      {
        title: "Hash the password",
        region: "hash",
        figure: <div className="bp-stack"><p className="bp-line"><span>password</span><span className="mono bp-secret">{pw === "" ? "(empty)" : pw}</span></p><p className="bp-line"><span>SHA-1</span><span className="mono">{h}</span></p></div>,
        text: <p>SHA-1 of the UTF-8 bytes, written as 40 upper-case hex characters. Change the password above and all 40 change.</p>,
      },
      {
        title: "Cut it in two",
        region: "split",
        figure: <HashSplit hash={h} />,
        text: <p>Five characters go out: <span className="mono">{prefix}</span>. The other 35 stay.</p>,
      },
      {
        title: "Read the reply",
        region: "parse",
        figure: <Reply rows={rows} label={`The ${rows.length} rows parsed from the reply for ${prefix}`} />,
        text: <p>The reply is text, one row to a line. Each good row becomes a suffix and a number. This sample holds {rows.length} rows. Blank lines, junk and repeats are skipped.</p>,
      },
      {
        title: "Find your suffix",
        region: "find",
        figure: <Reply rows={rows} mine={n > 0 ? suffix : undefined} label={`The reply for ${prefix}, with your row marked if it is there`} />,
        text: <p>{n > 0 ? <>The row for <span className="mono">{suffix.slice(0, 8)}...</span> says {fmt(n)}.</> : <>No row has the suffix <span className="mono">{suffix.slice(0, 8)}...</span>, so the count is 0.</>} A padding row also says 0, which is why a count of 0 is never a match.</p>,
      },
      {
        title: "Say yes or no",
        region: "check",
        figure: <p className="u-verdict" role="status">{n > 0 ? `Breached: seen ${fmt(n)} times.` : "Not breached: not in the reply."}</p>,
        text: <p>The function returns the prefix it sent, the suffix it kept, the rows and the count. Everything after that is policy: what the site does with the number.</p>,
      },
    ]
  }, [pw])
  return (
    <StepPlayer
      label="The range check, one step at a time"
      listings={listings}
      steps={steps}
      checkedLabel="Run in all five languages: same 19 lines each. SHA-1 checked against RFC 3174 vectors in lib/breach. Not checked: the real service."
      header={
        <div className="bp-ctl">
          <div className="u-field">
            <label htmlFor={`${uid}-pw`}>Password to check</label>
            <input id={`${uid}-pw`} type="text" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" spellCheck={false} />
          </div>
          <button type="button" className="u-btn-quiet" onClick={() => setPw("password")}><ArrowCounterClockwise size={16} aria-hidden /> Reset</button>
        </div>
      }
    />
  )
}

const CTX = contextWords("alice", "example")

export function BlocklistStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [pw, setPw] = useState("Password1234567")
  const [down, setDown] = useState(false)
  const [priv, setPriv] = useState(false)
  const [event, setEvent] = useState<"signup" | "login">("signup")
  const steps: PlayerStep[] = useMemo(() => {
    const { prefix, suffix } = splitHash(sha1Hex(pw))
    const body = down ? null : rowsToBody(sampleRows(prefix))
    const count = body === null ? null : countIn(body, suffix)
    const hit = localHit(pw, CTX)
    const out = event === "signup" ? screen(pw, CTX, body, priv) : { verdict: action("login", count), why: count === null ? "range check unavailable" : count > 0 ? `seen ${fmt(count)} times in breaches` : "not in the reply" }
    return [
      {
        title: "Fold the case",
        region: "normalise",
        figure: <div className="bp-stack">{localKeys(pw).map((k, i) => <p key={i} className="bp-line"><span>{i === 0 ? "lower case" : "without the tail"}</span><span className="mono">{k === "" ? "(nothing left)" : k}</span></p>)}</div>,
        text: <p>The local list is compared with the password in lower case, and again without trailing digits and symbols, so that Password1234567 meets the word password. This is only for the local list. The range query uses the password exactly as typed (after Unicode normalisation).</p>,
      },
      {
        title: "Ask the local list",
        region: "local",
        figure: <p className="u-verdict" role="status">{hit === "" ? "No match on the local list." : `Match: ${hit.replace("local list: ", "")}.`}</p>,
        text: <p>{hit === "" ? "Nothing local. The check goes on to the service." : "Refused here, before any request is made. The list is the same size every time and needs no network."} The list holds common passwords and context words: the username, the service name and the two joined.</p>,
      },
      {
        title: "Ask the service",
        region: "remote",
        figure: <p className="u-verdict" role="status">{down ? "No answer: unknown." : `Count: ${fmt(count ?? 0)}.`}</p>,
        text: <p>{down ? "The service did not answer, or answered with nothing. That is unknown. It is never treated as not breached." : event === "signup" && hit !== "" ? "On sign-up this step would not run, since the local list already refused. It is shown here for the same password." : `The prefix ${prefix} is sent and the suffix is looked up in the reply.`}</p>,
      },
      {
        title: "Decide",
        region: "decide",
        figure: <div className="bp-stack"><p className="u-verdict" role="status">{out.verdict}</p><p className="u-cap">{out.why}</p></div>,
        text: <p>{event === "login" ? "At login the person has typed the right password, so a match never locks them out: they are signed in and asked for a new one." : `At sign-up the length rule (${MIN_LEN} to ${MAX_LEN} characters), the local list and the service all have a say. When the service is down, an ordinary account is accepted and checked again later; a privileged one is refused for now.`}</p>,
      },
    ]
  }, [pw, down, priv, event])
  return (
    <StepPlayer
      label="The sign-up screen, one step at a time"
      listings={listings}
      steps={steps}
      checkedLabel="Run in all five languages: same 16 lines each. Not checked: Unicode normalisation (the listings use ASCII), and the real service."
      header={
        <div className="bp-stack">
          <div className="bp-ctl">
            <div className="u-field">
              <label htmlFor={`${uid}-pw`}>Password</label>
              <input id={`${uid}-pw`} type="text" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" spellCheck={false} />
            </div>
            <div className="u-field">
              <label htmlFor={`${uid}-ev`}>When</label>
              <select id={`${uid}-ev`} value={event} onChange={(e) => setEvent(e.target.value as "signup" | "login")}>
                <option value="signup">Sign-up or password change</option>
                <option value="login">Login</option>
              </select>
            </div>
          </div>
          <div className="bp-toggles">
            <label className="u-toggle"><input type="checkbox" checked={down} onChange={(e) => setDown(e.target.checked)} /> The service is down</label>
            <label className="u-toggle"><input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} /> Privileged account</label>
          </div>
        </div>
      }
    />
  )
}
