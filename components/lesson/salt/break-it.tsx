"use client"
// "Try to break it": pick a salting scheme and see what a thief sees and what cracking the table costs.
import { useId, useState } from "react"
import { SCHEMES, lab, type Scheme } from "@/lib/salt"
import "./salt.css"

const fmt = (n: number) => n.toLocaleString("en-US")
const short = (h: string) => (h.length > 14 ? `${h.slice(0, 12)}…` : h || "none")
const SITES = [4, 1000, 1_000_000]

const VERDICT: Record<Scheme, string> = {
  none: "No salt: equal passwords show as equal hashes, and one precomputed table cracks this site and every other site without a salt.",
  global: "One salt for everyone is only a longer unsalted hash. Alice and Bob still match, and the attacker builds one table for the site's salt and uses it on every row.",
  username: "The username differs inside one site, so rows no longer match. But \"admin\" is a username on thousands of sites, so tables built for it work everywhere, and a person with the same name and password on two sites gets the same hash twice.",
  short: "A 1-byte salt has only 256 values. The attacker builds 256 tables once, and then every row on every site with that scheme falls to them.",
  random: "Each user has their own salt, so the attacker pays full price for every row and tables cannot be reused. This is the one to copy.",
  reused: "Keeping the salt when the password changes means the old and the new hash can be compared. Bob changed his password and then changed it back, and the matching hashes show it. One pass of guesses also tests both.",
}

export function BreakIt() {
  const uid = useId()
  const [scheme, setScheme] = useState<Scheme>("none")
  const [users, setUsers] = useState(4)
  const r = lab(scheme, users)
  return (
    <section className="sa-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Try bad salting choices</p>
      <div className="sa-lab-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-s`}>How the salt is chosen</label>
          <select id={`${uid}-s`} value={scheme} onChange={(e) => setScheme(e.target.value as Scheme)}>
            {SCHEMES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-u`}>Users in the table</label>
          <select id={`${uid}-u`} value={users} onChange={(e) => setUsers(+e.target.value)}>
            {SITES.map((s) => <option key={s} value={s}>{fmt(s)}</option>)}
          </select>
        </div>
      </div>

      <div className="sa-scroll">
        <table className="sa-tbl">
          <caption>What the thief sees (first rows of the table)</caption>
          <thead><tr><th scope="col">Row</th><th scope="col">Salt</th><th scope="col">Hash</th></tr></thead>
          <tbody>
            {r.rows.map((row, i) => {
              const same = r.rows.filter((x) => x.hash === row.hash).length > 1
              return (
                <tr key={i}>
                  <td className="sa-name">{row.label}</td>
                  <td className="mono sa-salt">{short(row.salt)}</td>
                  <td><span className={`mono sa-hash${same ? " is-same" : ""}`}>{short(row.hash)}</span>{same && <span className="sa-tag">same</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="u-stats" role="group" aria-label="What the scheme costs the attacker">
        <p><b className="num">{fmt(r.hashes)}</b><span>hashes to try every guess on {fmt(users)} users</span></p>
        <p><b className="num">{r.equalShown ? "Yes" : "No"}</b><span>two rows match, so the table shows who shares a password</span></p>
        <p><b className="num">{r.reusable ? "Yes" : "No"}</b><span>a table built for this scheme also works on other sites</span></p>
      </div>

      <p className="u-verdict" role="status" aria-live="polite">{VERDICT[scheme]}</p>
    </section>
  )
}
