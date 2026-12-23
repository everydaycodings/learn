"use client"
// Level 4 lab: six attacks against printshop, and which checks it skips. A token is let in only when every check it reaches passes.
import { useMemo, useState } from "react"
import { CLIENT, EXPECT, K1, MALLORY, NOW, OTHER, OTHER_ISS, claimsText, headerText, jwksOf, mint, unsigned, validate, type StepId } from "@/lib/oidc"
import "./oidc.css"

const ATTACKS = [
  { id: "app", label: "A real token that example.com made for another app", token: mint(claimsText({ aud: "photoprint-app" }), K1) },
  { id: "replay", label: "A real token from an earlier sign-in, sent again", token: mint(claimsText({ nonce: "n-an-old-one" }), K1) },
  { id: "old", label: "A real token that expired a while ago", token: mint(claimsText({ exp: NOW - 1000 }), K1) },
  { id: "none", label: "A forged token with alg none and no signature", token: unsigned(claimsText()) },
  { id: "own", label: "A token signed by Mallory, with kid k1 written in the header", token: mint(claimsText(), MALLORY) },
  { id: "other", label: "A genuine token from a second provider printshop also trusts, claiming alice's sub", token: mint(claimsText({ iss: OTHER_ISS }), OTHER, headerText("o1")) },
]
const PROFILES: { id: string; label: string; skip: StepId[] }[] = [
  { id: "careful", label: "Checks everything", skip: [] },
  { id: "nonce", label: "Skips the nonce", skip: ["nonce"] },
  { id: "aud", label: "Skips aud", skip: ["aud"] },
  { id: "exp", label: "Skips exp", skip: ["exp"] },
  { id: "iss", label: "Skips iss", skip: ["iss"] },
  { id: "sig", label: "Skips the signature", skip: ["signature"] },
  { id: "trust", label: "Believes the token (skips alg, key id and signature)", skip: ["alg", "kid", "signature"] },
]
const keys = jwksOf(K1, OTHER) // printshop trusts two providers, so its key list holds both

export function BreakLab() {
  const [profile, setProfile] = useState("careful")
  const table = useMemo(() => Object.fromEntries(PROFILES.map((p) => [p.id, ATTACKS.map((a) => validate(a.token, keys, EXPECT, NOW, p.skip))])), [])
  const cur = PROFILES.find((p) => p.id === profile)!
  const rows = table[profile]
  const inCount = rows.filter((r) => r.accepted).length
  return (
    <div className="oi-lab u-panel" role="group" aria-label="Break printshop: which checks does it skip?">
      <div className="oi-cols">
        <fieldset className="oi-opts">
          <legend>Printshop&apos;s relying party</legend>
          {PROFILES.map((p) => <button key={p.id} type="button" className="u-btn-quiet" aria-pressed={profile === p.id} onClick={() => setProfile(p.id)}>{p.label}</button>)}
        </fieldset>
        <div className="oi-fig">
          <ul className="oi-list" aria-label="What each attack does">
            {ATTACKS.map((a, i) => {
              const v = rows[i]
              const at = v.steps.find((s) => s.status === "fail")
              return (
                <li key={a.id} className={v.accepted ? "is-in" : "is-out"}>
                  <b>{a.label}</b>
                  <span>{v.accepted ? `LET IN: printshop signs in ${v.claims!.sub as string}` : `Refused at the ${at?.id} check (${v.reason})`}</span>
                </li>
              )
            })}
          </ul>
          <p className="u-verdict" role="status">{cur.label}: {inCount} of {ATTACKS.length} attacks get in.</p>
        </div>
      </div>
      <p className="oi-note">Client id {CLIENT}. Each profile leaves out only the checks it names; every other check runs as usual.</p>
    </div>
  )
}
