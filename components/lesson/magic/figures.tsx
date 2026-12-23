"use client"
// Figures for the level 2 scroll: what is mailed and what is kept, the life of a link, scanners, the device cookie, and the "next" filter. Every verdict comes from lib/magic.ts.
import { ALICE, LinkStore, safeNext } from "@/lib/magic"
import { H1, T1, short } from "./parts"
import "./ml.css"

function Stored() {
  return (
    <div className="ml-fig">
      <p className="ml-box ml-box--key"><b>Mailed to alice (the token, 256 bits)</b><span className="mono ml-token">{short(T1, 32)}</span></p>
      <p className="ml-box"><b>Kept in the table (SHA-256 of the token)</b><span className="mono ml-hash">{short(H1, 32)}</span></p>
      <p className="ml-note">The token is 64 hex characters, 256 bits. A thief who copies the table has the hash and no way back to the token, and no list of guesses worth trying.</p>
    </div>
  )
}

function Life() {
  const mk = () => { const s = new LinkStore(); s.request(ALICE, "d-4f2a", T1, 0); return s }
  const rows: [string, string][] = [
    ["Alice presses the button at 30 s", (() => { const v = mk().confirm(T1, "d-4f2a", 30); return v.ok ? `signed in as ${v.user}` : v.why })()],
    ["She presses it again at 31 s", (() => { const s = mk(); s.confirm(T1, "d-4f2a", 30); return s.confirm(T1, "d-4f2a", 31).why })()],
    ["A browser with another cookie, at 30 s", mk().confirm(T1, "d-9b11", 30).why],
    ["Alice, but at 600 s (ten minutes)", mk().confirm(T1, "d-4f2a", 600).why],
    ["A token nobody was given", mk().confirm("0".repeat(64), "d-4f2a", 30).why],
  ]
  return (
    <table className="ml-tbl">
      <caption>One link, made at 0 s, tried five ways</caption>
      <thead><tr><th scope="col">Attempt</th><th scope="col">Answer</th></tr></thead>
      <tbody>{rows.map(([a, b]) => <tr key={a}><td>{a}</td><td className="mono">{b}</td></tr>)}</tbody>
    </table>
  )
}

function Scanner() {
  const run = (getSignsIn: boolean) => {
    const s = new LinkStore(false)
    s.request(ALICE, "d-4f2a", T1, 0)
    const log: string[] = []
    if (getSignsIn) { const g = s.getSignsIn(T1, "scanner", 1); log.push(`Scanner GET: ${g.ok ? "link used, scanner signed in" : g.why}`) }
    else log.push(`Scanner GET: ${s.preview(T1)}, link still unused`)
    const p = s.confirm(T1, "d-4f2a", 30)
    log.push(`Alice presses it: ${p.ok ? "signed in" : p.why}`)
    return log
  }
  return (
    <div className="ml-two">
      {[true, false].map((g) => (
        <div className="ml-box" key={String(g)}>
          <b>{g ? "A GET that signs in" : "A GET that shows a button"}</b>
          {run(g).map((l) => <span key={l} className="mono">{l}</span>)}
        </div>
      ))}
    </div>
  )
}

function Device() {
  const rows = [true, false].map((bind) => {
    const a = new LinkStore(bind); a.request(ALICE, "alice-laptop", T1, 0)
    const b = new LinkStore(bind); b.request(ALICE, "alice-laptop", T1, 0)
    const c = new LinkStore(bind); c.request("mallory@example.net", "mallory-laptop", T1, 0)
    const f = (v: { ok: boolean; why: string; user?: string }) => (v.ok ? `signed in as ${v.user}` : v.why)
    return [bind ? "Tied to the browser" : "Not tied", f(a.confirm(T1, "alice-laptop", 30)), f(b.confirm(T1, "alice-phone", 30)), f(c.confirm(T1, "alice-laptop", 30))]
  })
  return (
    <table className="ml-tbl">
      <caption>Who gets in, by where the link is opened</caption>
      <thead><tr><th scope="col" /><th scope="col">Alice asked, opens on the same laptop</th><th scope="col">Alice asked, opens on her phone</th><th scope="col">Mallory asked for her own link, Alice opens it</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}><th scope="row">{r[0]}</th>{r.slice(1).map((c, i) => <td key={i} className="mono">{c}</td>)}</tr>)}</tbody>
    </table>
  )
}

function Next() {
  const cases = ["/settings", "/a?b=1", "https://evil.example/", "//evil.example", "/\\evil.example", "/\t/evil.example"]
  return (
    <table className="ml-tbl">
      <caption>Where Alice lands after signing in</caption>
      <thead><tr><th scope="col">next= says</th><th scope="col">She is sent to</th></tr></thead>
      <tbody>{cases.map((c) => <tr key={c}><td className="mono">{c.replace("\t", "(tab)")}</td><td className="mono">{safeNext(c)}</td></tr>)}</tbody>
    </table>
  )
}

export function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "life") return <Life />
  if (show === "scanner") return <Scanner />
  if (show === "device") return <Device />
  if (show === "next") return <Next />
  return <Stored />
}
