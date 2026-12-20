"use client"
// Policy lab: the same password judged by the old composition rules and by NIST SP 800-63B-4, and how a breached-password check
// sends only 5 hex characters of its SHA-1. Everything is computed here, nothing is sent anywhere.
import { useId, useState } from "react"
import { BLOCKLIST, MIN_SINGLE, PREFIXES, checkPolicy, kAnon } from "@/lib/password"
import "./pw.css"

const EXAMPLES = ["Tr0ub4dor&3", "P@ssw0rd!", "purple tractor window", "correct horse battery staple", "aaaaaaaaaaaaaaa"]

function oldRule(p: string): string {
  const miss = [/[a-z]/.test(p) ? "" : "a lowercase letter", /[A-Z]/.test(p) ? "" : "a capital", /\d/.test(p) ? "" : "a digit", /[^A-Za-z0-9]/.test(p) ? "" : "a symbol", [...p].length >= 8 ? "" : "8 characters"].filter(Boolean)
  return miss.length ? `refused: needs ${miss.join(", ")}` : "accepted"
}

export function PolicyLab() {
  const uid = useId()
  const [pw, setPw] = useState("Tr0ub4dor&3")
  const n = [...pw].length
  const nist = pw ? checkPolicy(pw) : "type something"
  const k = pw ? kAnon(pw) : null
  const inList = BLOCKLIST.filter((b) => k && kAnon(b).prefix === k.prefix)

  return (
    <section className="pw-pol u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Test a password against two policies</p>
      <div className="u-field">
        <label htmlFor={`${uid}-pw`}>A password to test (it stays in this page)</label>
        <input id={`${uid}-pw`} className="mono" value={pw} onChange={(e) => setPw(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="pw-quick">
        {EXAMPLES.map((e) => <button key={e} type="button" className="u-btn-quiet" onClick={() => setPw(e)}>{e}</button>)}
      </div>
      <div className="pw-scroll">
        <table className="pw-tbl">
          <caption>Two ways to judge it: {n} characters</caption>
          <thead><tr><th scope="col">Policy</th><th scope="col">Verdict</th></tr></thead>
          <tbody>
            <tr><td className="pw-name">Old composition rules</td><td>{pw ? oldRule(pw) : "type something"}</td></tr>
            <tr><td className="pw-name">NIST SP 800-63B-4</td><td>{nist === "ok" ? "accepted" : `refused: ${nist}`}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="u-cap">NIST asks for at least {MIN_SINGLE} characters when the password is the only factor, counts every Unicode character once, and forbids composition rules. The blocklist here holds only {BLOCKLIST.length} passwords. A real one is a breach list.</p>
      {k && (
        <>
          <p className="pw-split mono" aria-label="SHA-1 of the password, split in two">
            <span className="pw-sent">{k.prefix}</span><span className="pw-kept">{k.suffix}</span>
          </p>
          <p className="u-why" role="status" aria-live="polite">
            Only the underlined 5 characters would leave your machine. There are {PREFIXES.toLocaleString("en-US")} possible prefixes, so a prefix fits a great many passwords and the service cannot tell which is yours. It returns every hash suffix that starts that way and you look for yours in the answer.
            {inList.length ? ` In this page's small blocklist, ${inList.length} password${inList.length === 1 ? "" : "s"} share${inList.length === 1 ? "s" : ""} this prefix.` : " None of this page's small blocklist share this prefix."}
          </p>
        </>
      )}
    </section>
  )
}
