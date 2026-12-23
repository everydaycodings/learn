"use client"
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { MOD, TTL, check, chances, hashCode, issue, newAcct, unbiasedCode } from "@/lib/push"
import { Code, fmt } from "./parts"
import "./pu.css"

const B1 = [255, 255, 255, 255, 42, 92, 145, 7]
const SENT_AT = 1000

export function PushStepper({ listings }: { listings: CodeListing[] }) {
  const [typed, setTyped] = useState("709511")
  const [wait, setWait] = useState(20)
  const steps: PlayerStep[] = useMemo(() => {
    const a = newAcct("alice")
    const sent = issue(a, SENT_AT, B1)
    const rec = { ...a.rec! }
    const res = check(a, typed, SENT_AT + wait)
    const hi = chances(2 ** 24, MOD, 0)
    const lo = chances(2 ** 24, MOD, 999999)
    return [
      { title: "Why four bytes and a cut-off", region: "bias", figure: <div className="pu-fig"><p className="pu-text num">3 bytes: code 000000 has {hi} chances, code 999999 has {lo}</p><p className="pu-text num">first block ffffffff: {unbiasedCode([255, 255, 255, 255]) ?? "thrown away"}</p><p className="pu-text num">second block 2a5c9107: <span className="pu-data">{unbiasedCode(B1)}</span></p></div>, text: <p>A number from 3 random bytes has 16,777,216 values, and 16,777,216 is not a multiple of 1,000,000. The leftover {fmt(2 ** 24 % MOD)} values land on the codes below that, so those codes have {hi} chances and the rest {lo}. With four bytes and a cut-off at 4,294,000,000 every code has exactly 4,294 chances.</p> },
      { title: "Send: store a hash, not the code", region: "issue", figure: <div className="pu-fig"><Code code={sent.code!} /><dl className="pu-rec"><dt>hash</dt><dd className="pu-text"><span className="pu-data">{rec.hash.slice(0, 16)}...</span></dd><dt>expires</dt><dd className="num">{rec.expires}</dd><dt>tries left</dt><dd className="num">{rec.triesLeft}</dd></dl></div>, text: <p>The code {sent.code} goes to the SMS provider. The record holds only its keyed hash, the expiry second {rec.expires} and {rec.triesLeft} tries. Alice&apos;s hash for the typed text &quot;{typed.trim()}&quot; would start {hashCode("alice", typed.trim()).slice(0, 8)}.</p> },
      { title: "Check what alice typed", region: "check", figure: <div className="pu-fig"><p className="pu-text">typed &quot;{typed}&quot; {wait} s after sending</p><p className="u-verdict" role="status" aria-live="polite">{res}</p></div>, text: <p>The order of refusals is: empty, no code, used, expired, too many tries, and only then the comparison. At {wait} seconds the code is {wait >= TTL ? "dead" : "alive"}, and the answer is <b>{res}</b>.</p> },
      { title: "Run it", region: "demo", figure: <div className="pu-fig"><p className="pu-text">Resends at 1010 (too-soon), 1040 and 1100 (sent), 1200 (limit).</p></div>, text: <p>The listing prints the bias counts, one send, the resend limits, then the answers for an empty box, the first code after it was replaced, the newest code, a code used twice, three wrong tries, and the expiry second.</p> },
    ]
  }, [typed, wait])
  return (
    <StepPlayer
      label="Text codes, step by step"
      listings={listings}
      steps={steps}
      checkedLabel="Output compared across all five languages; HMAC-SHA-256 checked against RFC 4231 test cases in the lesson's own tests"
      header={
        <div className="pu-ctl">
          <div className="u-field">
            <label htmlFor="pu-typed">What alice types</label>
            <input id="pu-typed" type="text" inputMode="numeric" maxLength={12} value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
          <div className="u-field">
            <label htmlFor="pu-wait">Seconds after the send: {wait}</label>
            <input id="pu-wait" className="u-range" type="range" min={0} max={400} value={wait} onChange={(e) => setWait(+e.target.value)} aria-valuetext={`${wait} seconds`} />
          </div>
          <button type="button" className="u-btn-quiet" onClick={() => { setTyped("709511"); setWait(20) }}>Reset</button>
        </div>
      }
    />
  )
}
