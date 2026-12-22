"use client"
// The two listings on the generic step player: the login (register, check, throttle) and the reset (request, redeem), with live values.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { ALICE, DEMO_ITER, DEMO_SALTS, FREE_TRIES, ITER, OLD_ITER, RESET_TOKEN, RESET_TTL, checkNew, issueReset, makeRecord, redeem, workFor } from "@/lib/login"
import "./login.css"

const fmt = (n: number) => n.toLocaleString("en-US")
const NAMES = [
  { id: "alice", label: "alice (stored at 600,000)", stored: ITER as number | null },
  { id: "bob", label: "bob (an old account, stored at 100,000)", stored: OLD_ITER as number | null },
  { id: "nobody", label: "nobody (no such account)", stored: null },
]

export function LoginStepper({ listings }: { listings: CodeListing[] }) {
  const [pw, setPw] = useState(ALICE.password)
  const [who, setWho] = useState("alice")
  const [tries, setTries] = useState(3)
  const steps: PlayerStep[] = useMemo(() => {
    const verdict = checkNew(pw)
    const rec = verdict === "ok" ? makeRecord(pw, DEMO_SALTS[0], DEMO_ITER) : ""
    const n = NAMES.find((x) => x.id === who)!
    const work = workFor(n.stored, { dummy: true, pad: true })
    const refused = tries > FREE_TRIES
    return [
      {
        title: "Check the new password, then store a record",
        region: "register",
        figure: (
          <div className="lg-stack">
            <p className="lg-line"><span>typed</span><span className="mono lg-secret">{pw || "(empty)"}</span></p>
            <p className="lg-line"><span>verdict</span><span role="status">{verdict === "ok" ? "ok: stored" : `refused: ${verdict}`}</span></p>
            <p className="lg-line"><span>record</span><span className="mono">{rec ? rec.replace(/\$([0-9a-f]{12})[0-9a-f]+/g, "$$$1…") : "none"}</span></p>
          </div>
        ),
        text: <p>Length and the blocklist, nothing else. The record is built here at a cost of {fmt(DEMO_ITER)} so the page stays quick; the listing uses {fmt(ITER)}. Change the password in the box above the stepper.</p>,
      },
      {
        title: "Check a sign-in",
        region: "check",
        figure: (
          <div className="lg-stack">
            <p className="lg-line"><span>name typed</span><span>{n.label}</span></p>
            <p className="lg-line"><span>work done</span><span className="num" role="status">{fmt(work)} iterations</span></p>
            <p className="lg-line"><span>reply to a wrong password</span><span className="mono">wrong user or password</span></p>
          </div>
        ),
        text: <p>Whoever the name is, a wrong password costs the same {fmt(work)} iterations and gets the same words. Pick another name in the box above the stepper and the numbers do not move.</p>,
      },
      {
        title: "Throttle failures per name",
        region: "throttle",
        figure: (
          <div className="lg-stack">
            <p className="lg-line"><span>failed tries so far</span><span className="num">{tries - 1}</span></p>
            <p className="lg-line"><span>try number {tries}</span><span role="status">{refused ? "refused: try again later, no hashing done" : "checked as usual"}</span></p>
          </div>
        ),
        text: <p>The first {FREE_TRIES} failures are checked. From the sixth the server refuses before it hashes anything, so a flood of guesses costs the server almost nothing. Move the slider above the stepper.</p>,
      },
    ]
  }, [pw, who, tries])
  return (
    <StepPlayer
      label="The login listing"
      listings={listings}
      steps={steps}
      checkedLabel="Listing run in all five languages and compared line by line; PBKDF2 itself checked against RFC 7914 vectors and OpenSSL."
      header={
        <div className="lg-ctl">
          <div className="u-field"><label htmlFor="lg-s-pw">New password</label><input id="lg-s-pw" value={pw} onChange={(e) => setPw(e.target.value)} spellCheck={false} autoComplete="off" /></div>
          <div className="u-field"><label htmlFor="lg-s-who">Name typed at sign-in</label>
            <select id="lg-s-who" value={who} onChange={(e) => setWho(e.target.value)}>{NAMES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></div>
          <div className="u-field"><label htmlFor="lg-s-n">Try number: {tries}</label><input id="lg-s-n" className="u-range" type="range" min={1} max={9} value={tries} onChange={(e) => setTries(+e.target.value)} /></div>
        </div>
      }
    />
  )
}

export function ResetStepper({ listings }: { listings: CodeListing[] }) {
  const [email, setEmail] = useState("alice@example.com")
  const [minutes, setMinutes] = useState(5)
  const [used, setUsed] = useState(false)
  const steps: PlayerStep[] = useMemo(() => {
    const exists = email === "alice@example.com"
    const r = { ...issueReset(RESET_TOKEN, 0), used }
    const out = redeem(r, RESET_TOKEN, minutes * 60)
    return [
      {
        title: "Ask for a link",
        region: "request",
        figure: (
          <div className="lg-stack">
            <p className="lg-line"><span>asked for</span><span className="mono">{email}</span></p>
            <p className="lg-line"><span>page says</span><span role="status">if that address has an account, we sent a link</span></p>
            <p className="lg-line"><span>emails sent</span><span className="num">{exists ? 1 : 0} (only the server and the inbox owner can see this)</span></p>
          </div>
        ),
        text: <p>The page says the same thing for a real and an invented address. Choose the address above the stepper and watch only the hidden line change.</p>,
      },
      {
        title: "Redeem the link",
        region: "redeem",
        figure: (
          <div className="lg-stack">
            <p className="lg-line"><span>emailed</span><span className="mono lg-secret">{RESET_TOKEN.slice(0, 16)}…</span></p>
            <p className="lg-line"><span>database</span><span className="mono">{r.hash.slice(0, 16)}…, expires after {RESET_TTL / 60} minutes</span></p>
            <p className="lg-line"><span>used after {minutes} min{used ? ", already used" : ""}</span><span role="status">{out === "ok" ? "ok: password changed, every session signed out" : out}</span></p>
          </div>
        ),
        text: <p>The server hashes the token it receives and looks that hash up. Move the time and the used box above the stepper to see each refusal.</p>,
      },
    ]
  }, [email, minutes, used])
  return (
    <StepPlayer
      label="The reset listing"
      listings={listings}
      steps={steps}
      checkedLabel="Listing run in all five languages and compared line by line."
      header={
        <div className="lg-ctl">
          <div className="u-field"><label htmlFor="lg-r-e">Address typed</label>
            <select id="lg-r-e" value={email} onChange={(e) => setEmail(e.target.value)}><option>alice@example.com</option><option>nobody@example.com</option></select></div>
          <div className="u-field"><label htmlFor="lg-r-t">Minutes until the link is used: {minutes}</label><input id="lg-r-t" className="u-range" type="range" min={1} max={20} value={minutes} onChange={(e) => setMinutes(+e.target.value)} /></div>
          <label className="u-toggle"><input type="checkbox" checked={used} onChange={(e) => setUsed(e.target.checked)} /> Link already used once</label>
        </div>
      }
    />
  )
}
