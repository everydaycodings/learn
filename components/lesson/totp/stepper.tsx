"use client"
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { ALICE_KEY, ALICE_SECRET, NOW, base32Decode, hotpTrace, otpauthUri, timeStep, totp, verify } from "@/lib/totp"
import { Cells, Code, Window } from "./parts"
import "./tp.css"

export function TotpStepper({ listings }: { listings: CodeListing[] }) {
  const [now, setNow] = useState(NOW)
  const steps: PlayerStep[] = useMemo(() => {
    const step = timeStep(now)
    const tr = hotpTrace(ALICE_KEY, step)
    const bytes = base32Decode(ALICE_SECRET)
    const prev = totp(ALICE_KEY, now - 30)
    const v = verify(ALICE_KEY, tr.code, now, step - 1)
    const again = verify(ALICE_KEY, tr.code, now, step)
    const slow = verify(ALICE_KEY, prev, now, step)
    return [
      { title: "Decode the secret", region: "base32", figure: <div className="tp-fig"><p className="tp-text"><span className="tp-secret">{ALICE_SECRET}</span></p><Cells bytes={bytes} label="Decoded secret" /></div>, text: <p>Each of the 32 letters is 5 bits, so the 32 characters carry 160 bits, which is 20 bytes. These bytes are the HMAC key.</p> },
      { title: "One code for one counter", region: "hotp", figure: <div className="tp-fig"><Cells bytes={tr.msg} label="Counter bytes" /><Cells bytes={tr.digest} pick={[tr.offset, tr.offset + 1, tr.offset + 2, tr.offset + 3]} last={19} label="HMAC output" /><p className="tp-text num">offset {tr.offset}, value {tr.value}, code {tr.code}</p></div>, text: <p>Counter {step} as 8 bytes, then HMAC-SHA-1, then 4 bytes picked by the last nibble of the digest, then the last six digits.</p> },
      { title: "The counter is the time", region: "totp", figure: <div className="tp-fig"><p className="tp-text num">{now} ÷ 30 → step {step}</p><Code code={tr.code} /></div>, text: <p>Unix time {now} is in step {step}, so the code is {tr.code}.</p> },
      { title: "Check with a window and refuse a used step", region: "verify", figure: <Window serverStep={step} used={step} />, text: <p>With step {step - 1} marked used: this moment&apos;s code is {v.result} (step {v.step}). Submitted again after use it is {again.result}. The previous step&apos;s code {prev} arriving after is {slow.result}.</p> },
      { title: "Run it", region: "demo", figure: <div className="tp-fig"><p className="tp-text">{otpauthUri().split(/(?=[?&])/).flatMap((part, i) => [i ? <wbr key={`w${i}`} /> : null, part])}</p></div>, text: <p>The link is what the QR code holds. The listing prints the RFC vectors first, then alice&apos;s step and code, then five submissions in a row.</p> },
    ]
  }, [now])
  return (
    <StepPlayer
      label="TOTP, step by step"
      listings={listings}
      steps={steps}
      checkedLabel="Output checked in all five languages against RFC 4226 Appendix D and RFC 6238 Appendix B"
      header={
        <div className="tp-ctl">
          <div className="u-field">
            <label htmlFor="tp-now">Unix time (seconds)</label>
            <input id="tp-now" type="number" inputMode="numeric" min={60} max={4000000000} value={now} onChange={(e) => setNow(Math.max(60, Math.floor(+e.target.value || 0)))} />
          </div>
          <button type="button" className="u-btn-quiet" onClick={() => setNow(NOW)}>Reset</button>
        </div>
      }
    />
  )
}
