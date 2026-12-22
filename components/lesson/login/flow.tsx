"use client"
// The Level 2 figure. `show` is one of policy, record, signin, same, limits, reset.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { ALICE, ALICE_RECORD, ITER, OLD_ITER, RESET_TOKEN, RESET_TTL, checkNew, guessesWithin, issueReset, oldRule, redeem, workFor } from "@/lib/login"
import "./login.css"

const fmt = (n: number) => n.toLocaleString("en-US")
const PASSWORDS = ["Tr0ub4dor&3", ALICE.password, "correct horse battery staple", "aaaaaaaaaaaaaaaa"]

function Policy() {
  return (
    <figure className="scr-f lg-scroll" role="group" aria-label="Four passwords against the old rule and the current rules">
      <table className="lg-tbl">
        <caption>Four passwords, two rule sets</caption>
        <thead><tr><th scope="col">Password</th><th scope="col">Old rule: capital, digit, symbol</th><th scope="col">Length and blocklist</th></tr></thead>
        <tbody>
          {PASSWORDS.map((p) => (
            <tr key={p}>
              <td className="mono">{p}</td>
              <td><span className="lg-mark" data-on={oldRule(p) ? "yes" : undefined}>{oldRule(p) ? "accepted" : "refused"}</span></td>
              <td>{checkNew(p) === "ok" ? <span className="lg-mark" data-on="yes">accepted</span> : <><span className="lg-mark">refused</span> <span className="u-cap">{checkNew(p)}</span></>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="u-cap">The old rule accepts the short one and refuses the strong one. The new rules refuse what is short or known. A long, silly password such as aaaaaaaaaaaaaaaa gets through them, which is why the blocklist should be a real breach list.</p>
    </figure>
  )
}

function Record({ now }: { now: boolean }) {
  const [, algo, cost, salt, hash] = ALICE_RECORD.split("$")
  return (
    <figure className="scr-f lg-stack" role="group" aria-label="The stored record, and an old account being upgraded">
      <ul className="lg-parts">
        <li className="lg-part"><b>Algorithm</b><span className="mono">{algo}</span></li>
        <li className="lg-part"><b>Cost</b><span className="mono">{cost}</span></li>
        <li className="lg-part"><b>Salt</b><span className="mono lg-salt">{salt.slice(0, 10)}…</span></li>
        <li className="lg-part"><b>Hash</b><span className="mono">{hash.slice(0, 10)}…</span></li>
      </ul>
      <p className="lg-line"><span>bob, stored</span><span className="mono">i={fmt(OLD_ITER)}</span></p>
      <p className="lg-line"><span>bob signs in</span><span>right password: the site checks at i={fmt(OLD_ITER)}, then hashes what he typed again at i={fmt(ITER)} with a new salt</span></p>
      <p className="lg-line"><span>bob, stored</span><span className="mono">{now ? `i=${fmt(ITER)}` : "..."}</span></p>
    </figure>
  )
}

const SIGNIN = ["Find the record for the name typed. If there is none, take the dummy record.", "Read the cost and the salt from the record.", "Hash the typed password with them. Top up an old, cheap record to today's cost.", "Compare in constant time. A missing name always fails here, after the work is done.", "Reply with the same words for every failure. Count the failure against the name."]
function Signin({ upto }: { upto: number }) {
  return (
    <figure className="scr-f" role="group" aria-label="The five steps of a sign-in">
      <ol className="lg-steps">{SIGNIN.map((s, i) => <li key={s} data-on={i === upto ? "" : undefined} aria-current={i === upto ? "step" : undefined}>{s}</li>)}</ol>
    </figure>
  )
}

function Same() {
  const rows: [string, number | null][] = [["no such user", null], ["alice, stored at i=600,000", ITER], ["bob, stored at i=100,000", OLD_ITER]]
  const cols = [["Quick exit", { dummy: false, pad: false }], ["Dummy hash", { dummy: true, pad: false }], ["Dummy hash and top-up", { dummy: true, pad: true }]] as const
  return (
    <figure className="scr-f lg-scroll" role="group" aria-label="Hash iterations spent by a wrong password, three designs">
      <table className="lg-tbl">
        <caption>Iterations spent on a wrong password. Equal numbers mean equal time.</caption>
        <thead><tr><th scope="col">Name typed</th>{cols.map(([c]) => <th key={c} scope="col" className="num">{c}</th>)}</tr></thead>
        <tbody>{rows.map(([label, stored]) => <tr key={label}><th scope="row">{label}</th>{cols.map(([c, o]) => <td key={c} className="num">{fmt(workFor(stored, o))}</td>)}</tr>)}</tbody>
      </table>
      <p className="u-cap">Only the last column is the same on every row.</p>
    </figure>
  )
}

function Limits() {
  const spans: [string, number][] = [["1 minute", 60], ["1 hour", 3600], ["1 day", 86400], ["1 week", 604800]]
  return (
    <figure className="scr-f lg-scroll" role="group" aria-label="Guesses an attacker gets at one account">
      <table className="lg-tbl">
        <caption>Guesses at one account, if the attacker can send 10 a second</caption>
        <thead><tr><th scope="col">In</th><th scope="col" className="num">No limit</th><th scope="col" className="num">Lock 10 min after 5</th><th scope="col" className="num">Doubling wait after 5</th></tr></thead>
        <tbody>{spans.map(([l, s]) => <tr key={l}><th scope="row">{l}</th><td className="num">{fmt(guessesWithin(s, "none"))}</td><td className="num">{fmt(guessesWithin(s, "lockout"))}</td><td className="num">{fmt(guessesWithin(s, "backoff"))}</td></tr>)}</tbody>
      </table>
      <p className="u-cap">The wait doubles from 1 second and stops growing at one hour.</p>
    </figure>
  )
}

function ResetFig() {
  const r = issueReset(RESET_TOKEN, 0)
  const rows: [string, string][] = [
    ["Link used after 5 minutes", redeem(r, RESET_TOKEN, 300)],
    [`Link used after ${RESET_TTL / 60} minutes`, redeem(r, RESET_TOKEN, RESET_TTL)],
    [`Link used after ${RESET_TTL / 60} minutes and 1 second`, redeem(r, RESET_TOKEN, RESET_TTL + 1)],
    ["Link used a second time", redeem({ ...r, used: true }, RESET_TOKEN, 301)],
    ["A guessed token", redeem(r, "0".repeat(64), 301)],
    ["The stored hash typed as the token", redeem(r, r.hash, 301)],
  ]
  return (
    <figure className="scr-f lg-stack" role="group" aria-label="A reset link, tried six ways">
      <p className="lg-line"><span>Emailed</span><span className="mono lg-secret">{RESET_TOKEN.slice(0, 16)}…</span></p>
      <p className="lg-line"><span>Database keeps</span><span className="mono">{r.hash.slice(0, 16)}…, expires at {RESET_TTL} s, unused</span></p>
      <div className="lg-scroll">
        <table className="lg-tbl"><caption>Six tries</caption><tbody>{rows.map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody></table>
      </div>
    </figure>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  switch (show) {
    case "record": return <Record now={false} />
    case "upgrade": return <Record now />
    case "step1": return <Signin upto={0} />
    case "step3": return <Signin upto={2} />
    case "step5": return <Signin upto={4} />
    case "same": return <Same />
    case "limits": return <Limits />
    case "reset": return <ResetFig />
    default: return <Policy />
  }
}
export const LoginScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={Figure}>{children}</Scrolly>
