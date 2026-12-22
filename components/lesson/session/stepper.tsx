"use client"
// The store listing on the generic step player: id, create, lookup, rotate, login, destroy and the Set-Cookie header, with a gap you can change.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { ABSOLUTE, IDLE, NAME, Store, USER, logoutHeader, sessionHeader, wellFormed } from "@/lib/session"
import "./session.css"

const show = (u: string | null) => (u === null ? "none" : u === "" ? "anonymous" : u)

export function SessionStepper({ listings }: { listings: CodeListing[] }) {
  const [gap, setGap] = useState(1400)
  const steps: PlayerStep[] = useMemo(() => {
    const s = new Store()
    const id = s.create(USER, 0)
    const got = s.lookup(id, gap)
    const idleLeft = IDLE - gap
    const t = new Store()
    const anon = t.create("", 5000)
    const logged = t.login(anon, USER, 5100)
    const u = new Store(); const a = u.create(USER, 0); const rot = u.rotate(a, 600)!
    const w = new Store(); w.create(USER, 0); w.create("bob", 0); w.create(USER, 0)
    const e = new Store(); const x = e.create(USER, 0); e.destroy(x)
    return [
      {
        title: "Make an id", region: "id",
        figure: (
          <div className="ss-fig">
            <p className="ss-box ss-box--key"><b>The id</b><span className="mono">{id}</span></p>
            <table className="ss-tbl"><caption>Is it the right shape?</caption><tbody>
              {[id, "", "constructor", id.slice(0, 8)].map((v, i) => <tr key={i}><td className="mono">{v === "" ? "(empty)" : v.length > 16 ? v.slice(0, 8) + "…" : v}</td><td>{wellFormed(v) ? "yes" : "no, refused"}</td></tr>)}
            </tbody></table>
          </div>
        ),
        text: <p>16 bytes from a secure random generator is 128 bits, written as 32 hex characters. This listing uses a counter that looks random, so that every run prints the same ids. The shape check comes first: empty, short and odd strings never reach the table.</p>,
      },
      {
        title: "Create a session", region: "create",
        figure: <table className="ss-tbl"><thead><tr><th scope="col">id</th><th scope="col">user</th><th scope="col">created</th><th scope="col">last seen</th></tr></thead><tbody><tr><td className="mono">{id.slice(0, 8)}…</td><td>{USER}</td><td className="num">0</td><td className="num">0</td></tr></tbody></table>,
        text: <p>One row: the id, who it belongs to, when it was created and when it was last used. The browser gets only the id.</p>,
      },
      {
        title: "Look it up", region: "lookup",
        figure: (
          <div className="ss-fig">
            <div className="ss-bar" role="img" aria-label={`A bar of ${IDLE} seconds with a mark at ${Math.min(gap, IDLE)}`}>
              <span style={{ left: 0, width: `${Math.min(100, (gap / IDLE) * 100)}%` }} />
              <i style={{ left: `${Math.min(100, (gap / IDLE) * 100)}%` }} />
            </div>
            <p className="u-cap">{gap} s since last use. Idle limit {IDLE} s. Absolute limit {ABSOLUTE} s, so the absolute clock is not the one that decides here.</p>
            <p className="u-verdict" role="status">Lookup at t = {gap}: {show(got)}</p>
          </div>
        ),
        text: <p>Two clocks. The idle clock restarts at every use. The absolute clock never restarts. {got === null ? `At ${gap} s the idle limit of ${IDLE} s is reached, so the row is removed.` : `${idleLeft} s are left before the idle limit, so the row is kept and its last seen time moves to ${gap}.`} Change the gap under the stepper.</p>,
      },
      {
        title: "Rotate the id", region: "rotate",
        figure: (
          <div className="ss-fig">
            <p className="ss-box"><b>Old id, now</b><span className="mono">{a.slice(0, 8)}… {show(u.lookup(a, 601))}</span></p>
            <p className="ss-box ss-box--key"><b>New id</b><span className="mono">{rot.slice(0, 8)}… {show(u.lookup(rot, 601))}</span></p>
            <p className="u-cap">Created stays 0, so the 8 hour limit still counts from the login.</p>
          </div>
        ),
        text: <p>A new id for the same session. The old one stops working at once. The created time is copied, not reset: if rotating restarted it, the absolute limit would never arrive.</p>,
      },
      {
        title: "Login always starts fresh", region: "login",
        figure: (
          <div className="ss-fig">
            <p className="ss-box"><b>Before login (anonymous id)</b><span className="mono">{anon.slice(0, 8)}…</span></p>
            <p className="ss-box ss-box--key"><b>After login</b><span className="mono">{logged.slice(0, 8)}… {show(t.lookup(logged, 5101))}</span></p>
            <p className="u-cap">The anonymous id now gives: {show(t.lookup(anon, 5101))}.</p>
          </div>
        ),
        text: <p>Whatever id arrived with the login request is destroyed and a new session is made. This one line is the defence against session fixation, which level 2 explains and level 4 lets you attack.</p>,
      },
      {
        title: "Destroy it, here and everywhere", region: "destroy",
        figure: (
          <div className="ss-fig">
            <p className="u-verdict" role="status">After logout, the old id gives: {show(e.lookup(x, 10))}</p>
            <p className="u-cap">Three sessions exist: alice twice, bob once. Logging alice out everywhere removes {w.destroyAll(USER)} and leaves {w.rows.size}.</p>
          </div>
        ),
        text: <p>Logout deletes the row on the server. Clearing the cookie in the browser is not enough, because a copy of the id would still work. Logging out everywhere deletes every row of one user.</p>,
      },
      {
        title: "Build the Set-Cookie header", region: "cookie",
        figure: (
          <div className="ss-fig">
            <p className="ss-head mono">Set-Cookie: {sessionHeader(id)}</p>
            <p className="ss-head mono">Set-Cookie: {logoutHeader()}</p>
            <p className="u-cap">Top: login. Bottom: logout, the same cookie with Max-Age=0.</p>
          </div>
        ),
        text: <p>The name {NAME} follows the three rules of the prefix: Secure, Path=/ and no Domain. The builder refuses a value with a semicolon or line break, and SameSite=None without Secure. To remove a cookie, send the same name and attributes with Max-Age=0.</p>,
      },
    ]
  }, [gap])

  const header = (
    <div className="u-field">
      <label htmlFor="ss-gap">Seconds since Alice&apos;s last request: {gap}</label>
      <input id="ss-gap" type="range" className="u-range" min={0} max={2400} step={100} value={gap} onChange={(e) => setGap(+e.target.value)} />
    </div>
  )
  return <StepPlayer label="A session store step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: ids, two timeouts, rotation, login, logout and the Set-Cookie header, in all five languages" />
}
