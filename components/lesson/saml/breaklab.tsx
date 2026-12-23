"use client"
// Level 4 lab: nine attacks against the app, and which checks it skips. An attack gets in only when every check it reaches passes.
import { useMemo, useState } from "react"
import { ATTACKS, attackVerdict, type Ctx } from "@/lib/saml"
import "./saml.css"

const PROFILES: { id: string; label: string; opt: Partial<Ctx> }[] = [
  { id: "careful", label: "Runs every check", opt: {} },
  { id: "first", label: "Checks the signature, then reads the first assertion", opt: { skip: ["ids", "shape"], lenient: true, read: "first" } },
  { id: "sig", label: "Skips the signature", opt: { skip: ["reference", "signature"], read: "first" } },
  { id: "aud", label: "Skips the audience", opt: { skip: ["audience"] } },
  { id: "rcp", label: "Skips the recipient", opt: { skip: ["recipient"] } },
  { id: "time", label: "Skips the times", opt: { skip: ["time"] } },
  { id: "reply", label: "Skips InResponseTo", opt: { skip: ["reply"] } },
  { id: "replay", label: "Keeps no list of used IDs", opt: { skip: ["replay"] } },
  { id: "both", label: "Skips InResponseTo and keeps no list of used IDs", opt: { skip: ["reply", "replay"] } },
]

export function BreakLab() {
  const [profile, setProfile] = useState("careful")
  const table = useMemo(() => Object.fromEntries(PROFILES.map((p) => [p.id, ATTACKS.map((a) => attackVerdict(a, p.opt))])), [])
  const cur = PROFILES.find((p) => p.id === profile)!
  const rows = table[profile]
  const inCount = rows.filter((r) => r.accepted).length
  return (
    <div className="sm-lab u-panel" role="group" aria-label="Break the app: which checks does it skip?">
      <div className="sm-cols">
        <fieldset className="sm-opts">
          <legend>The app&apos;s SAML code</legend>
          {PROFILES.map((p) => <button key={p.id} type="button" className="u-btn-quiet" aria-pressed={profile === p.id} onClick={() => setProfile(p.id)}>{p.label}</button>)}
        </fieldset>
        <div className="sm-fig">
          <ul className="sm-list" aria-label="What each attack does">
            {ATTACKS.map((a, i) => {
              const v = rows[i]
              const at = v.rows.find((s) => s.status === "fail")
              return (
                <li key={a.id} className={v.accepted ? "is-in" : "is-out"}>
                  <b>{a.label}</b>
                  <span>{v.accepted ? `LET IN: the app signs in ${v.nameId}` : `Refused at the ${at?.id} check (${v.reason})`}</span>
                </li>
              )
            })}
          </ul>
          <p className="u-verdict" role="status">{cur.label}: {inCount} of {ATTACKS.length} attacks get in.</p>
        </div>
      </div>
      <p className="sm-note">Each profile leaves out only what it names. Every other check runs as usual.</p>
    </div>
  )
}
