"use client"
// Level 4 lab: who gets which account, when printshop matches on the email and when it matches on iss + sub.
import { useMemo, useState } from "react"
import { EMAIL, ISS, K1, OTHER_ISS, SUB, link, newRp, provider, type Account } from "@/lib/oidc"
import "./oidc.css"

const SCENES = [
  { id: "alice", label: "Alice signs in again", claims: { iss: ISS, sub: SUB, email: EMAIL }, who: "alice" },
  { id: "mallory", label: "Mallory signs in at another provider with alice's email", claims: { iss: OTHER_ISS, sub: "m-77", email: EMAIL }, who: "mallory" },
  { id: "renamed", label: "Alice changed her address at example.com", claims: { iss: ISS, sub: SUB, email: "alice@newmail.example" }, who: "alice" },
] as const

export function LinkLab() {
  const [by, setBy] = useState<"email" | "iss+sub">("email")
  const [scene, setScene] = useState<(typeof SCENES)[number]["id"]>("mallory")
  const out = useMemo(() => {
    const s = SCENES.find((x) => x.id === scene)!
    const rp = newRp(provider(ISS, K1))
    const id = link(rp, s.claims, by)
    return { s, id, accounts: rp.accounts as Account[] }
  }, [by, scene])
  const owner = out.id === 1 ? "alice's account" : "a new, empty account"
  const wrong = out.s.who === "mallory" ? out.id === 1 : out.id !== 1
  return (
    <div className="oi-lab u-panel" role="group" aria-label="Account matching lab">
      <div className="oi-cols">
        <div className="oi-form">
          <fieldset className="oi-opts">
            <legend>Printshop matches accounts on</legend>
            <button type="button" className="u-btn-quiet" aria-pressed={by === "email"} onClick={() => setBy("email")}>the email</button>
            <button type="button" className="u-btn-quiet" aria-pressed={by === "iss+sub"} onClick={() => setBy("iss+sub")}>iss + sub</button>
          </fieldset>
          <fieldset className="oi-opts">
            <legend>What happens</legend>
            {SCENES.map((x) => <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={scene === x.id} onClick={() => setScene(x.id)}>{x.label}</button>)}
          </fieldset>
        </div>
        <div className="oi-fig">
          <table className="oi-tbl">
            <caption>Printshop&apos;s accounts before the sign-in</caption>
            <thead><tr><th scope="col">Account</th><th scope="col">iss</th><th scope="col">sub</th><th scope="col">email</th></tr></thead>
            <tbody><tr><td className="num">1</td><td className="mono">{ISS.replace("https://", "")}</td><td className="mono">{SUB}</td><td className="mono">{EMAIL}</td></tr></tbody>
          </table>
          <p className="oi-note">The token says: iss {out.s.claims.iss.replace("https://", "")}, sub {out.s.claims.sub}, email {out.s.claims.email}.</p>
          <p className="u-verdict" role="status">
            {out.s.who === "mallory" ? "Mallory" : "Alice"} lands in account {out.id}, {owner}. {wrong ? (out.s.who === "mallory" ? "That hands Mallory alice's data." : "Alice has lost her data: she now sees an empty account.") : "That is the right outcome."}
          </p>
        </div>
      </div>
    </div>
  )
}
