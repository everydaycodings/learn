"use client"
// The config listing on the generic step player: each region gets a small live figure built from lib/authbuild.ts.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { BASE, PHC_EXAMPLE, OWASP, SCRYPT, SESSION_TTL, DAY, betterAuthCookie, hostPrefixOk, originAllowed, parsePhc, rateStep, slideExpiry, starletteCookie } from "@/lib/authbuild"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./authbuild.css"

export function AuthbuildStepper({ listings }: { listings: CodeListing[] }) {
  const [phc, setPhc] = useState(PHC_EXAMPLE)
  const [days, setDays] = useState(0.5)
  const [httpOnly, setHttpOnly] = useState(true)
  const [secure, setSecure] = useState(true)
  const [method, setMethod] = useState("POST")
  const [origin, setOrigin] = useState(BASE)
  const [site, setSite] = useState("same-origin")
  const [tries, setTries] = useState<{ ok: boolean; at: number }[]>([])
  const [spent, setSpent] = useState(false)
  const [spend, setSpend] = useState(true)
  const [second, setSecond] = useState<string | null>(null)

  const steps: PlayerStep[] = useMemo(() => {
    const p = parsePhc(phc)
    const t0 = 1000
    let state: [boolean, number, number] = [true, 0, 0]
    for (const t of tries) state = rateStep(state[1], state[2], t.at, 10, 60)
    const now = t0 + days * DAY
    const slid = slideExpiry(t0 + SESSION_TTL, now, SESSION_TTL)
    const cookieBA = betterAuthCookie("Yqs0hDZV…", { httpOnly, secure })
    const cookiePy = starletteCookie("Yqs0hDZV…", { httpOnly, secure })
    const allowed = originAllowed(method, origin === "(none)" ? "" : origin, site === "(none)" ? "" : site, BASE)
    return [
      {
        title: "Open the database",
        region: "database",
        figure: (
          <div className="ab-cols">
            <div className="ab-col"><h4>Better Auth makes</h4><p className="u-cap">user, account, session, verification, twoFactor, rateLimit. We add audit_event and used_totp.</p></div>
            <div className="ab-col"><h4>FastAPI: we write</h4><p className="u-cap">users, accounts, sessions, verification_tokens, two_factor, audit_events, used_totp, rate_limits, oidc_logins. The first six are the design lesson&apos;s tables.</p></div>
          </div>
        ),
        text: <p>Both stacks use SQLite, one file, so the tests need no server. Better Auth&apos;s migration command creates its tables from the options it is given. The Python side lists its SQL. Foreign keys are switched on for each connection, or the cascades do nothing.</p>,
      },
      {
        title: "Hash passwords with Argon2id",
        region: "passwords",
        figure: (
          <div className="ab-stp">
            <div className="u-field">
              <label htmlFor="ab-phc">A stored hash</label>
              <input id="ab-phc" className="mono" value={phc} onChange={(e) => setPhc(e.target.value)} spellCheck={false} autoComplete="off" />
            </div>
            <p className="u-verdict" role="status">
              {p ? `${p.algorithm}, version ${p.version}, ${p.memoryKiB / 1024} MiB of memory, ${p.passes} passes, ${p.lanes} lanes. ${p.memoryKiB / 1024 >= OWASP.argonMinMemoryMiB && p.passes >= 2 ? "At or above" : "Below"} the OWASP minimum of ${OWASP.argonMinMemoryMiB} MiB and 2 passes.` : "Not an Argon2id string in the standard form: the verifier returns false."}
            </p>
            <button type="button" className="u-link" onClick={() => setPhc(PHC_EXAMPLE)} disabled={phc === PHC_EXAMPLE}>Put the hash back</button>
          </div>
        ),
        text: <p>Better Auth&apos;s own default is scrypt with {SCRYPT.memoryMiB} MiB, below OWASP&apos;s scrypt minimum of {OWASP.scryptMemoryMiB} MiB, so we hand it Argon2id functions through its <code>password</code> option. pwdlib&apos;s recommended hasher already uses these settings. The salt and the settings travel inside the string.</p>,
      },
      {
        title: "Give sessions a lifetime",
        region: "sessions",
        figure: (
          <div className="ab-stp">
            <div className="u-field">
              <label htmlFor="ab-days">Days since the session was last pushed forward: {days.toFixed(1)}</label>
              <input id="ab-days" className="u-range" type="range" min={0} max={7} step={0.5} value={days} onChange={(e) => setDays(+e.target.value)} />
            </div>
            <p className="u-verdict" role="status">{slid === t0 + SESSION_TTL ? `Nothing changes: the session still ends ${SESSION_TTL / DAY} days after it was last pushed.` : `The expiry moves to seven days from now (${(slid - now) / DAY} days left).`}</p>
          </div>
        ),
        text: <p>Seven days, pushed forward when a request arrives more than a day after the last push. That is Better Auth&apos;s default, written out. The Python code does the same in <code>find_session</code>, so a busy user stays signed in and an idle one does not.</p>,
      },
      {
        title: "Name the cookie and set every flag",
        region: "cookies",
        figure: (
          <div className="ab-stp">
            <div className="ab-flags">
              <label className="u-toggle"><input type="checkbox" checked={httpOnly} onChange={(e) => setHttpOnly(e.target.checked)} /> HttpOnly</label>
              <label className="u-toggle"><input type="checkbox" checked={secure} onChange={(e) => setSecure(e.target.checked)} /> Secure</label>
            </div>
            <p className="u-cap">Better Auth writes</p><code className="ab-cookie">{cookieBA}</code>
            <p className="u-cap">Starlette writes</p><code className="ab-cookie">{cookiePy}</code>
            <p className="u-verdict" role="status">{hostPrefixOk(cookieBA) ? "The browser accepts the __Host- name." : "The browser would refuse this __Host- cookie: it must be Secure."} {httpOnly ? "Page scripts cannot read it." : "A script on the page can read it."}</p>
          </div>
        ),
        text: <p>The name starts with <code>__Host-</code>, which makes the browser insist on Secure, Path=/ and no Domain. Better Auth adds the name and flags from options. With Starlette you pass every flag to <code>set_cookie</code>, because its defaults leave Secure and HttpOnly off.</p>,
      },
      {
        title: "Refuse other sites",
        region: "csrf",
        figure: (
          <div className="ab-stp">
            <div className="ab-two">
              <div className="u-field"><label htmlFor="ab-m">Method</label><select id="ab-m" value={method} onChange={(e) => setMethod(e.target.value)}><option>GET</option><option>POST</option></select></div>
              <div className="u-field"><label htmlFor="ab-o">Origin header</label><select id="ab-o" value={origin} onChange={(e) => setOrigin(e.target.value)}><option>{BASE}</option><option>https://evil.example</option><option>(none)</option></select></div>
              <div className="u-field"><label htmlFor="ab-s">Sec-Fetch-Site header</label><select id="ab-s" value={site} onChange={(e) => setSite(e.target.value)}><option>same-origin</option><option>cross-site</option><option>(none)</option></select></div>
            </div>
            <p className="u-verdict" role="status">{allowed ? "Allowed." : "Refused with a 403."}</p>
          </div>
        ),
        text: <p>Better Auth checks the Origin of any request that carries a cookie, and both of its switches are written out as false so a default cannot change under you. The Python function does the same job for every route that changes something. The cookie&apos;s SameSite=Lax is the first fence and this is the second.</p>,
      },
      {
        title: "Limit attempts",
        region: "limits",
        figure: (
          <div className="ab-stp">
            <button type="button" className="u-btn" onClick={() => setTries([...tries, { ok: true, at: t0 + tries.length }])}>Try to sign in</button>
            <ul className="ab-tries" aria-label="Attempts so far">{tries.map((t, i) => { let s: [boolean, number, number] = [true, 0, 0]; for (const x of tries.slice(0, i + 1)) s = rateStep(s[1], s[2], x.at, 10, 60); return <li key={i} className={s[0] ? "" : "is-no"}>{i + 1}: {s[0] ? "ok" : "429"}</li> })}</ul>
            <p className="u-verdict" role="status">{tries.length === 0 ? "Ten tries a minute from one address." : state[0] ? `${tries.length} tries so far, all answered.` : `Try ${tries.length} was refused with 429.`}</p>
            <button type="button" className="u-link" onClick={() => setTries([])} disabled={tries.length === 0}>Start again</button>
          </div>
        ),
        text: <p>Better Auth&apos;s limiter is built in but off outside production, and its defaults are 100 requests per 10 seconds, 3 per 10 seconds on sign-in paths. We switch it on, keep the table in the database so every server process shares it, and allow ten sign-ins a minute. The key is the address, so the proxy must set it truthfully.</p>,
      },
      {
        title: "Send the emails",
        region: "email",
        figure: (
          <div className="ab-stp"><p>Verify: the link works for one hour.</p><p>Reset: the link works for fifteen minutes, once, and every session ends when it is used.</p><p>The sender is a function you pass in. In the tests it pushes to a list.</p></div>
        ),
        text: <p>Neither library sends mail. You give each a function, and the tests read what it was given. <code>requireEmailVerification</code> means no session until the address is proven. The reset reply says &quot;if this email exists&quot; whether it does or not.</p>,
      },
      {
        title: "Add a second factor",
        region: "two-factor",
        figure: (
          <div className="ab-stp">
            <label className="u-toggle"><input type="checkbox" checked={spend} onChange={(e) => { setSpend(e.target.checked); setSpent(false); setSecond(null) }} /> Spend each code once</label>
            <button type="button" className="u-btn" onClick={() => { if (!spent) { setSpent(true); setSecond(null) } else setSecond(spend ? "refused: this code was already used" : "accepted: the code worked a second time") }}>{spent ? "Send the same code again" : "Send Alice's code"}</button>
            <p className="u-verdict" role="status">{second ?? (spent ? "Alice's code was accepted." : "Nothing sent yet.")}</p>
          </div>
        ),
        text: <p>Better Auth&apos;s plugin accepts a code in this period and one either side, and caps wrong tries. It does not remember used codes, and our test shows a code signing a second person in. So the hook in this step writes each (user, code) pair to a table whose primary key refuses a repeat. The Python code does the same.</p>,
      },
      {
        title: "Sign in with a provider",
        region: "oidc",
        figure: (
          <table className="ab-tbl"><caption>What the callback checks</caption><thead><tr><th scope="col">Check</th><th scope="col">Stops</th></tr></thead>
            <tbody>
              <tr><td>state matches the one we made, once</td><td>a forged or replayed callback</td></tr>
              <tr><td>nonce in the ID token matches</td><td>an ID token from another login</td></tr>
              <tr><td>signature, issuer, audience, expiry</td><td>a token from another provider, app or time</td></tr>
              <tr><td>code verifier (PKCE)</td><td>a stolen code</td></tr>
              <tr><td>email verified by the provider</td><td>taking over an account by email alone</td></tr>
            </tbody></table>
        ),
        text: <p>Better Auth&apos;s generic OAuth plugin reads the provider&apos;s discovery document and verifies the ID token with <code>requireIdTokenVerification</code>. Authlib builds the redirect and swaps the code in Python, and joserfc checks the token. Each row of the table has a test.</p>,
      },
      {
        title: "Keep an audit trail",
        region: "audit",
        figure: (
          <table className="ab-tbl"><caption>One row per event</caption><thead><tr><th scope="col">Stored</th><th scope="col">Never stored</th></tr></thead>
            <tbody><tr><td>time, event name, user id, address, did it work</td><td>passwords, codes, tokens, links</td></tr></tbody></table>
        ),
        text: <p>A hook after every auth call writes a row. A test runs Alice&apos;s whole journey and then searches every row for her passwords and every token. It finds none.</p>,
      },
      {
        title: "Put it together",
        region: "build",
        figure: <div className="ab-stp"><p>Better Auth: one options object, a migration, then <code>betterAuth(options)</code>.</p><p>FastAPI: <code>init_db</code> in the routes file&apos;s <code>create_app</code>, with the Settings object on <code>app.state</code>.</p></div>,
        text: <p>The TypeScript options are one plain object, so a test can copy it and turn one setting off. The Python flags live on a frozen Settings object for the same reason.</p>,
      },
    ] as PlayerStep[]
  }, [phc, days, httpOnly, secure, method, origin, site, tries, spent, spend, second])

  return <StepPlayer label="The set-up, piece by piece" listings={listings} steps={steps} checkedLabel="Run against Better Auth 1.7.31 and FastAPI 0.168.4: 29 tests on the first and 36 on the second, including every attack in the lab" />
}
