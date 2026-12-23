"use client"
// Level 1 figure: two browser tabs. Click the button on evil.example and watch what travels, then turn a defence on. Every verdict comes from lib/csrf.ts.
import { useId, useState } from "react"
import { APP, EVIL, SID, cookieSent, relation, simulate, type DefenceId, type Outcome, type SameSite } from "@/lib/csrf"
import "./cf.css"

const DEFS: { id: string; name: string; attr: SameSite; d: DefenceId; note: string }[] = [
  { id: "none", name: "No defence", attr: "None", d: "cookie", note: "The session cookie is sent on every request." },
  { id: "lax", name: "Cookie with SameSite=Lax", attr: "Lax", d: "cookie", note: "The browser keeps the cookie off a cross-site form post." },
  { id: "token", name: "A secret token in every form", attr: "None", d: "sync", note: "The server wants a token that only its own pages know." },
  { id: "origin", name: "Check where the request came from", attr: "None", d: "fetchmeta", note: "The server reads the headers the browser adds and refuses other sites." },
]
const rel = relation(EVIL, APP)

export function AttackFigure() {
  const uid = useId()
  const [def, setDef] = useState("none")
  const [sent, setSent] = useState<Outcome[]>([])
  const cfg = DEFS.find((x) => x.id === def)!
  const last = sent[sent.length - 1]
  const out = simulate("form", cfg.d, cfg.attr)
  const cookieOn = cookieSent(cfg.attr, rel, "POST", true)
  const balance = 1000 - 100 * sent.filter((s) => s.through).length
  const lines = [
    "POST /transfer HTTP/1.1",
    "Host: example.com",
    `Origin: ${EVIL}`,
    `Sec-Fetch-Site: ${rel}`,
    cookieOn ? `Cookie: __Host-sid=${SID.slice(0, 6)}…` : "(no Cookie header: the browser held it back)",
    "",
    "to=mallory&amount=100" + (cfg.d === "sync" ? "   (no token: the attacker cannot read it)" : ""),
  ]
  return (
    <section className="cf-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Two browser tabs: click the button on evil.example and watch the request</p>
      <fieldset className="cf-opts">
        <legend>What does example.com do?</legend>
        {DEFS.map((x) => (
          <label key={x.id} className="u-toggle"><input type="radio" name={`${uid}-d`} checked={def === x.id} onChange={() => setDef(x.id)} /> {x.name}</label>
        ))}
      </fieldset>
      <p className="cf-note">{cfg.note}</p>
      <div className="cf-tabs">
        <div className="cf-tab">
          <h4>Tab 1: example.com</h4>
          <p>Alice is logged in. Her balance:</p>
          <p><span className="cf-chip cf-chip--data mono">{balance}</span></p>
        </div>
        <div className="cf-tab">
          <h4>Tab 2: evil.example</h4>
          <p>A page that says &ldquo;You won a prize!&rdquo; and has a hidden form that posts to example.com.</p>
          <button type="button" className="u-btn" onClick={() => setSent([...sent, out])}>Click the prize button</button>
        </div>
      </div>
      <div className="cf-box">
        <b>The request the browser sends to example.com</b>
        <pre className="cf-pre mono">{lines.join("\n")}</pre>
      </div>
      <p className="u-verdict" role="status">
        {last
          ? last.through
            ? `Server: 200. 100 went to mallory. Alice has ${balance} left. ${last.why}.`
            : `Server: refused. Alice still has ${balance}. Why: ${last.why}.`
          : "Nothing has been sent yet. Click the button in tab 2."}
      </p>
      <button type="button" className="u-btn-quiet" onClick={() => setSent([])}>Reset the balance to 1000</button>
    </section>
  )
}
