"use client"
// Level 4 lab: build a request from the headers a browser sends and see what the decision function says. The verdict comes from lib/csrf.ts decide().
import { useId, useState } from "react"
import { APP, EVIL, POLICY, SIBLING, decide, type Policy } from "@/lib/csrf"
import "./cf.css"

const MISSING = "(missing)"
const OPT = {
  method: ["POST", "GET", "PUT", "DELETE"],
  site: [MISSING, "same-origin", "same-site", "cross-site", "none", "bogus"],
  origin: [MISSING, APP, EVIL, SIBLING, "null", APP + ".evil.example"],
  referer: [MISSING, APP + "/account", EVIL + "/page", APP + ".evil.example/"],
}
const START = { method: "POST", site: "cross-site", origin: EVIL, referer: MISSING, sameSite: false, noHeaders: false }
const val = (v: string) => (v === MISSING ? null : v)

export function DecideLab() {
  const uid = useId()
  const [s, setS] = useState(START)
  const policy: Policy = { ...POLICY, sameSite: s.sameSite ? "allow" : "deny", noHeaders: s.noHeaders ? "allow" : "deny" }
  const v = decide({ method: s.method, secFetchSite: val(s.site), origin: val(s.origin), referer: val(s.referer) }, policy)
  const sel = (key: "method" | "site" | "origin" | "referer", label: string) => (
    <div className="u-field">
      <label htmlFor={`${uid}-${key}`}>{label}</label>
      <select id={`${uid}-${key}`} value={s[key]} onChange={(e) => setS({ ...s, [key]: e.target.value })}>
        {OPT[key].map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  )
  return (
    <section className="cf-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Decision function for a request that may change something</p>
      <div className="cf-ctl">
        {sel("method", "Method")}
        {sel("site", "Sec-Fetch-Site")}
        {sel("origin", "Origin")}
        {sel("referer", "Referer")}
      </div>
      <fieldset className="cf-opts">
        <legend>Policy</legend>
        <label className="u-toggle"><input type="checkbox" checked={s.sameSite} onChange={(e) => setS({ ...s, sameSite: e.target.checked })} /> Allow same-site (sibling subdomains)</label>
        <label className="u-toggle"><input type="checkbox" checked={s.noHeaders} onChange={(e) => setS({ ...s, noHeaders: e.target.checked })} /> With no headers at all, assume it is not a browser</label>
      </fieldset>
      <p className="u-verdict" role="status">{v.allow ? "Allowed" : "Refused"}: {v.why}.</p>
      <button type="button" className="u-btn-quiet" onClick={() => setS(START)}>Back to the start</button>
    </section>
  )
}
