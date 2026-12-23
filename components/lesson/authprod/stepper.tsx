"use client"
// The three listings on the generic step player. Each region gets a small live figure built from lib/authprod.ts.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { ATTACKER, CAP, DELAYS, GOOD_ENV, KNOBS, LONDON, PARIS, PROXY, SYDNEY, TRUSTED, clientIp, delayFor, distanceKm, impossibleTravel, problems, redact } from "@/lib/authprod"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./ad.css"

export function LimitsStepper({ listings }: { listings: CodeListing[] }) {
  const [header, setHeader] = useState(`198.51.100.9, ${ATTACKER}`)
  const [peer, setPeer] = useState(PROXY)
  const [fails, setFails] = useState(0)
  const steps: PlayerStep[] = useMemo(() => {
    const ip = clientIp(header, peer, TRUSTED)
    return [
      {
        title: "Find the address",
        region: "client-ip",
        figure: (
          <div className="ad-panel">
            <div className="u-field"><label htmlFor="ad-hdr">X-Forwarded-For, as it arrives</label><input id="ad-hdr" className="mono" value={header} onChange={(e) => setHeader(e.target.value)} spellCheck={false} autoComplete="off" /></div>
            <div className="u-field"><label htmlFor="ad-peer">The machine that connected</label>
              <select id="ad-peer" value={peer} onChange={(e) => setPeer(e.target.value)}>
                <option value={PROXY}>{PROXY} (our proxy)</option>
                <option value="203.0.113.99">203.0.113.99 (a stranger, straight to us)</option>
              </select></div>
            <p className="u-verdict" role="status">We use {ip}. {peer === PROXY ? "The header was read from the right, skipping our own proxies." : "The connection did not come from our proxy, so the header was ignored."}</p>
          </div>
        ),
        text: <p>The header is a list. Each proxy adds the address it saw at the right end, so the right end is the one we can trust and the left end is whatever the client wrote. If the connection did not come from a proxy of ours, the whole header is the client&apos;s own writing and we use the address of the connection.</p>,
      },
      {
        title: "Wait longer after each failure",
        region: "throttle",
        figure: (
          <div className="ad-panel">
            <button type="button" className="u-btn" onClick={() => setFails(fails + 1)}>A wrong guess</button>
            <p className="u-verdict" role="status">{fails === 0 ? `The first four wrong guesses are free. The longest wait is ${CAP} seconds.` : `${fails} wrong ${fails === 1 ? "guess" : "guesses"} in a row. ${delayFor(fails) === 0 ? "No wait yet." : `The next try must wait ${delayFor(fails)} ${delayFor(fails) === 1 ? "second" : "seconds"}.`}`}</p>
            <ol className="ad-chips" aria-label="Seconds to wait after each failure">{DELAYS.map((d) => <li key={d.failure} className={d.failure === fails ? "is-wait" : undefined}>{d.failure}: {d.wait}</li>)}</ol>
            <button type="button" className="u-link" onClick={() => setFails(0)} disabled={fails === 0}>Alice signs in correctly: start again</button>
          </div>
        ),
        text: <p>Five wrong tries are free, so a typing mistake costs nothing. After that the wait doubles, up to fifteen minutes. The count belongs to one address and one account. A correct sign-in clears it. Nobody is locked out, because an attacker&apos;s failures only slow that attacker&apos;s own address.</p>,
      },
      {
        title: "Plug it into the library",
        region: "plugin",
        figure: (
          <table className="ad-tbl"><caption>Three places the rule runs</caption><thead><tr><th scope="col">Where</th><th scope="col">What it does</th></tr></thead>
            <tbody>
              <tr><td>In front of the app</td><td>Writes one clean address into X-Forwarded-For</td></tr>
              <tr><td>Before sign-in</td><td>Asks the throttle. If it says wait, answer 429 with Retry-After</td></tr>
              <tr><td>After sign-in</td><td>Records a failure, or clears the count on success. A refused try is not counted</td></tr>
            </tbody></table>
        ),
        text: <p>The library&apos;s own limiter counts requests per address and path, and does not know about accounts. This plugin adds the account-aware throttle before the sign-in route. The FastAPI version is a middleware that does the same three things.</p>,
      },
    ]
  }, [header, peer, fails])
  return <StepPlayer label="Limits behind a proxy, piece by piece" listings={listings} steps={steps} checkedLabel="Run against Better Auth 1.7.31 and FastAPI 0.168.4 with forged headers, a direct connection and Alice signing in from another address" />
}

export function AuditStepper({ listings }: { listings: CodeListing[] }) {
  const DEFAULT = "GET /api/auth/verify-email?token=eyJhbGciOi.abc.def&callbackURL=/"
  const [text, setText] = useState(DEFAULT)
  const [pace, setPace] = useState(10)
  const steps: PlayerStep[] = useMemo(() => [
    {
      title: "One event, one line",
      region: "event",
      figure: <p className="ad-pre">{`{"at":"2026-12-22T10:00:00.000Z","event":"sign_in","who":"571191b322b4bc77","ip":"${ATTACKER}","ok":false}`}</p>,
      text: <p>Five fields: when, what, who, where and whether it worked. The &quot;who&quot; is a keyed hash of the email, so the same person always has the same 16 characters and the log never holds the address. There is no field for a body or a header, so there is nowhere to put a password.</p>,
    },
    {
      title: "Scrub what you do not control",
      region: "redact",
      figure: (
        <div className="ad-panel">
          <div className="u-field"><label htmlFor="ad-red">A line from somewhere else</label><input id="ad-red" className="mono" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" /></div>
          <p className="ad-pre" aria-live="polite">{String(redact(text))}</p>
          <button type="button" className="u-link" onClick={() => setText(DEFAULT)} disabled={text === DEFAULT}>Put the line back</button>
        </div>
      ),
      text: <p>This is a backstop, not the main defence. It hides tokens in addresses, bearer values, cookie values and any field named like a secret. The main defence is the first step: log fixed fields, not whatever arrived.</p>,
    },
    {
      title: "Alerts on the events",
      region: "alerts",
      figure: (
        <div className="ad-panel">
          <div className="u-field"><label htmlFor="ad-pace">Different accounts failing from one address in ten minutes</label>
            <input id="ad-pace" type="range" className="u-range" min={1} max={20} value={pace} onChange={(e) => setPace(+e.target.value)} /></div>
          <p className="u-verdict" role="status">{pace} accounts: {pace >= 10 ? "alert, credential stuffing" : "no alert"}. A person with typos fails on one account, so it stays at 1.</p>
          <p>London to Sydney: {Math.round(distanceKm(LONDON, SYDNEY)).toLocaleString("en")} km in 2 hours, {impossibleTravel(LONDON, SYDNEY) ? "alert" : "fine"}. London to Paris: {Math.round(distanceKm(LONDON, PARIS))} km, {impossibleTravel(LONDON, PARIS) ? "alert" : "fine"}.</p>
        </div>
      ),
      text: <p>Both rules read the same lines. The numbers are examples: set yours from your own normal traffic, or you will alert on everything or on nothing. Travel needs a place for each address from a lookup database, which can be wrong by hundreds of kilometres, so nothing under 500 km counts.</p>,
    },
    {
      title: "Plug it into the library",
      region: "plugin",
      figure: <p className="ad-pre">{`{"event":"password_reset","ok":true}  <- yes\n{"path":"/reset-password","body":{"newPassword":"..."}}  <- never`}</p>,
      text: <p>After each auth route the hook writes one line from the five fields. It uses the path and never the query string, because that is where tokens travel. A redirect that the library throws as an error still counts as success when its status is below 400.</p>,
    },
  ], [text, pace])
  return <StepPlayer label="Logging, piece by piece" listings={listings} steps={steps} checkedLabel="Run against Better Auth 1.7.31 and FastAPI 0.168.4: Alice's whole journey searched for every secret, a naive logger that fails the same search, and a real alert" />
}

export function ConfigStepper({ listings }: { listings: CodeListing[] }) {
  const [unsafe, setUnsafe] = useState<string[]>([])
  const toggle = (id: string) => setUnsafe((u) => (u.includes(id) ? u.filter((x) => x !== id) : [...u, id]))
  const steps: PlayerStep[] = useMemo(() => {
    const env = { ...GOOD_ENV, ...Object.fromEntries(KNOBS.filter((k) => unsafe.includes(k.id)).map((k) => [k.env, k.unsafe])) }
    const found = problems(env)
    const knobFigure = (ids: string[]) => (
      <div className="ad-panel">
        {KNOBS.filter((k) => ids.includes(k.id)).map((k) => (
          <label key={k.id} className="u-toggle"><input type="checkbox" checked={unsafe.includes(k.id)} onChange={() => toggle(k.id)} /> {k.name}: unsafe ({k.env}={k.unsafe})</label>
        ))}
        <p className="u-verdict" role="status">{found.filter((f) => ids.some((i) => f.startsWith(`${i}:`))).join(" ") || "Nothing to refuse."}</p>
      </div>
    )
    return [
      { title: "A secret that is long and random", region: "secret", figure: knobFigure(["secret"]), text: <p>The library only warns about a short or low-entropy secret and boots anyway. We refuse. The list form, newest first with a version, means a later rotation is a change of settings.</p> },
      { title: "Production, and only production", region: "mode", figure: knobFigure(["mode"]), text: <p>Better Auth reads <code>NODE_ENV</code> once, at start-up. Anything else, including <code>staging</code>, gets development defaults.</p> },
      { title: "An https address, and exact origins", region: "url", figure: knobFigure(["url", "origins"]), text: <p>The base URL is what cookies and links are built from. Each trusted origin is one exact site, because a star accepts every site.</p> },
      { title: "Secure cookies stay on", region: "cookies", figure: knobFigure(["cookies"]), text: <p>The cookie flags are written out in the build lesson. This check catches a deployment setting that switches the Secure flag off for a test and is never switched back.</p> },
      { title: "A real mail sender", region: "mail", figure: knobFigure(["mail"]), text: <p>A console sender prints the link and sends nothing, so nobody could verify or reset. It is also how a link ends up in a log. The same check covers the provider settings when one is configured.</p> },
      {
        title: "Refuse, with every reason",
        region: "boot",
        figure: (
          <div className="ad-panel">
            <ul className="ad-list">{found.map((f) => <li key={f} className="ad-item mono">{f}</li>)}</ul>
            <p className="u-verdict" role="status">{found.length === 0 ? "The server starts." : `The server refuses to start: ${found.length} ${found.length === 1 ? "problem" : "problems"}.`}</p>
          </div>
        ),
        text: <p>All problems are listed at once, so one deploy fixes them all. A message names a setting and never quotes its value.</p>,
      },
      { title: "Tell browsers to stay on https", region: "headers", figure: <p className="ad-pre">strict-transport-security: max-age=31536000; includeSubDomains</p>, text: <p>One year is 31,536,000 seconds. Browsers that have seen the header refuse plain http for that long. Send it from the proxy as well: this is the backstop.</p> },
      {
        title: "Rotate a secret",
        region: "rotate",
        figure: (
          <table className="ad-tbl"><caption>Rotation, in order</caption><thead><tr><th scope="col">Step</th><th scope="col">Better Auth</th><th scope="col">FastAPI</th></tr></thead>
            <tbody>
              <tr><td>1. Add the new secret</td><td>2:new,1:old</td><td>none: one secret at a time</td></tr>
              <tr><td>2. Re-encrypt</td><td>rewrite each row under version 2</td><td>rewrite each row with MultiFernet</td></tr>
              <tr><td>3. Remove the old one</td><td>1:old is deleted</td><td>deploy the new secret</td></tr>
              <tr><td>Sessions</td><td>end (the cookie signature)</td><td>stay (random ids)</td></tr>
            </tbody></table>
        ),
        text: <p>Removing the old secret first leaves every two-factor secret unreadable. The tests drop it early and watch verification fail, then do it in the right order.</p>,
      },
      { title: "Migrate before you start", region: "migrations", figure: <p className="ad-pre">pending tables: user, session, account, verification, twoFactor, rateLimit</p>, text: <p>On an empty database the library lists these six tables. Run the migration as a deploy step. At start-up only check that the list is empty, so two servers starting together do not both try.</p> },
      { title: "After a restore", region: "restore", figure: <p className="ad-pre">delete from session; delete from verification</p>, text: <p>A backup remembers sessions that were signed out and reset links that were spent. Deleting them after a restore costs everyone one sign-in and closes that door.</p> },
    ] as PlayerStep[]
  }, [unsafe])
  return <StepPlayer label="Start-up checks, piece by piece" listings={listings} steps={steps} checkedLabel="Run against Better Auth 1.7.31 and FastAPI 0.168.4: every unsafe setting refused alone, a real boot, a rotation with the old secret dropped too early, and a restore" />
}
