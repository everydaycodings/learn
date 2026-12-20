"use client"
// The from-scratch PBKDF2 listing on the generic step player. The figures are computed by lib/password.ts, which the listing matches.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { USERS, fromHex, fromText, hmacSha256, pbkdf2, pbkdf2Block, toHex } from "@/lib/password"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./pw.css"

const SALT = fromHex(USERS[0].salt)
const short = (b: number[]) => `${toHex(b).slice(0, 12)}…`
const fmt = (n: number) => n.toLocaleString("en-US")
// the listing's own output line, computed once: 1,000 iterations of alice's password
let cached: string | undefined
const aliceThousand = () => (cached ??= toHex(pbkdf2(fromText("hunter2"), SALT, 1000, 32)))

export function PbkdfStepper({ listings }: { listings: CodeListing[] }) {
  const [pw, setPw] = useState("hunter2")
  const [iters, setIters] = useState(4)

  const steps: PlayerStep[] = useMemo(() => {
    const key = fromText(pw)
    const n = Math.min(Math.max(iters, 1), 12)
    const { block, us } = pbkdf2Block(key, SALT, n, 1, n)
    const running = us.map((_, i) => us.slice(0, i + 1).reduce((a, u) => a.map((x, k) => x ^ u[k])))
    const second = pbkdf2Block(key, SALT, n, 2).block
    return [
      {
        title: "One keyed hash does all the work",
        region: "prf",
        figure: (
          <div className="pw-stp">
            <p className="pw-stp-line"><span className="pw-stp-label">key</span><span className="mono">{pw}</span><span className="u-cap">the password</span></p>
            <p className="pw-stp-line"><span className="pw-stp-label">data</span><span className="mono">{short(SALT)} + 00000001</span><span className="u-cap">salt, block number</span></p>
            <p className="pw-stp-line"><span className="pw-stp-label">HMAC</span><span className="mono pw-u">{toHex(hmacSha256(key, [...SALT, 0, 0, 0, 1]))}</span></p>
          </div>
        ),
        text: <p>PBKDF2 needs one tool: HMAC-SHA-256 with the password as its key. Feed it the salt and the block number and it gives 32 bytes. Everything else is a loop around this call.</p>,
      },
      {
        title: `Chain ${n} HMACs and XOR them together`,
        region: "block",
        figure: (
          <div className="pw-stp">
            {us.map((u, i) => (
              <p className="pw-stp-line" key={i}>
                <span className="pw-stp-label">U{i + 1}</span><span className="mono pw-u">{short(u)}</span>
                <span className="u-cap">so far</span><span className="mono pw-t">{short(running[i])}</span>
              </p>
            ))}
            <p className="pw-stp-line"><span className="pw-stp-label">block</span><span className="mono pw-t">{toHex(block)}</span></p>
          </div>
        ),
        text: <p>Each U is the HMAC of the one before, so the chain has to be computed in order. The running XOR of all of them is the block. With {fmt(n)} iteration{n === 1 ? "" : "s"} that is {fmt(n)} HMAC call{n === 1 ? "" : "s"}. Change the iterations above and the rows change with it.</p>,
      },
      {
        title: "Blocks of 32 bytes make a longer key",
        region: "derive",
        figure: (
          <div className="pw-stp">
            <p className="pw-stp-line"><span className="pw-stp-label">block 1</span><span className="mono pw-t">{short(block)}</span></p>
            <p className="pw-stp-line"><span className="pw-stp-label">block 2</span><span className="mono pw-t">{short(second)}</span><span className="u-cap">made with block number 2</span></p>
            <div className="u-stats" role="group" aria-label="Cost of 64 bytes">
              <p><b className="num">{fmt(2 * n)}</b><span>HMAC calls for 64 bytes</span></p>
              <p><b className="num">{fmt(n)}</b><span>for the usual 32</span></p>
            </div>
          </div>
        ),
        text: <p>A hash is 32 bytes. For a longer key, PBKDF2 repeats the whole chain with the next block number. Asking for 64 bytes costs the defender double. An attacker who only needs the first 32 bytes to test a guess does not have to pay for the second block, so never ask for more than the hash size when storing passwords.</p>,
      },
      {
        title: "Check it against a library",
        region: "check",
        figure: (
          <div className="pw-stp">
            <p className="pw-stp-line"><span className="pw-stp-label">alice</span><span className="mono">hunter2, 1000 iterations</span></p>
            <p className="pw-stp-line"><span className="mono pw-t">{aliceThousand()}</span></p>
            <p className="u-cap">The listing prints exactly this line and then confirms that the platform&rsquo;s own PBKDF2 agrees.</p>
          </div>
        ),
        text: <p>Correct output is the test. The listing checks the published vector from RFC 7914 and then the platform&rsquo;s PBKDF2 on Alice&rsquo;s salt from the last lesson. Your own version is for learning. In production, call the library.</p>,
      },
    ]
  }, [pw, iters])

  const header = (
    <>
      <div className="u-field">
        <label htmlFor="pw-pw">Password</label>
        <input id="pw-pw" className="mono" value={pw} onChange={(e) => setPw(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="u-field">
        <label htmlFor="pw-it">Iterations shown (1 to 12)</label>
        <input id="pw-it" type="number" min={1} max={12} value={iters} onChange={(e) => setIters(Math.min(12, Math.max(1, Math.round(+e.target.value) || 1)))} />
      </div>
      <div className="sp-wide">
        <button type="button" className="u-link" onClick={() => { setPw("hunter2"); setIters(4) }} disabled={pw === "hunter2" && iters === 4}>
          <ArrowCounterClockwise size={14} aria-hidden /> Reset to the lesson example
        </button>
      </div>
    </>
  )

  return <StepPlayer label="PBKDF2 step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: PBKDF2 from scratch, the RFC 7914 vector and a library cross-check" />
}
