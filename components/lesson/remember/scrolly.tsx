"use client"
// Level 2 figure: the design in six stops. Every cookie, hash and verdict comes from lib/remember.ts.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { DAY, FRESH, NAME, SENSITIVE, Store, USER, allowed, hashValidator, short, type Action, type Via } from "@/lib/remember"
import "./rm.css"

const s = new Store()
const c0 = s.issue(USER, "laptop", 0)
const [sel, v0] = c0.split(":")
const h0 = hashValidator(v0)
const r1 = s.redeem(c0, DAY)
const c1 = r1.cookie!
const [, v1] = c1.split(":")
const h1 = s.rows.get(sel)!.hash
const later = s.redeem(c0, 2 * DAY) // the old cookie comes back

const Box = ({ title, children, tone }: { title: string; children: ReactNode; tone?: "key" | "lock" }) => (
  <p className={`rm-box${tone ? ` rm-box--${tone}` : ""}`}><b>{title}</b><span className="mono">{children}</span></p>
)
const Row = ({ sel: a, hash, note }: { sel: string; hash: string; note?: string }) => (
  <tr><td className="mono">{a}</td><td>{USER}</td><td className="mono">{short(hash)}</td><td>{note ?? ""}</td></tr>
)
const Table = ({ rows }: { rows: ReactNode }) => (
  <table className="rm-tbl">
    <caption>The server&apos;s table</caption>
    <thead><tr><th scope="col">selector</th><th scope="col">user</th><th scope="col">hash of validator</th><th scope="col">note</th></tr></thead>
    <tbody>{rows ?? <tr><td colSpan={4} className="rm-empty">no row</td></tr>}</tbody>
  </table>
)
const reauth: [Action, Via, number][] = [["read inbox", "remember", 5 * DAY], ["change email", "remember", 5 * DAY], ["pay", "password", FRESH], ["pay", "password", FRESH + 60]]

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "wrong") {
    return (
      <div className="rm-fig rm-scroll">
        <table className="rm-tbl">
          <caption>Four ways to remember a login that fail</caption>
          <thead><tr><th scope="col">Cookie holds</th><th scope="col">What goes wrong</th></tr></thead>
          <tbody>
            <tr><td className="mono">alice</td><td>Anyone can type bob. The cookie says who you are and proves nothing.</td></tr>
            <tr><td className="mono">alice + her password hash</td><td>A stolen cookie hands over something that can be cracked offline, and it lives for weeks in the browser.</td></tr>
            <tr><td className="mono">one random token, stored as it is</td><td>Safe against guessing, but a copy of the database is a copy of every cookie.</td></tr>
            <tr><td className="mono">that token, compared with ==</td><td>The compare can stop at the first wrong character, and the time it takes tells a patient attacker how many were right.</td></tr>
          </tbody>
        </table>
      </div>
    )
  }
  if (show === "split") {
    return (
      <div className="rm-fig">
        <Box title="The cookie, as the browser holds it" tone="key">{`${NAME}=${sel}:${v0}`}</Box>
        <p className="rm-note">Left of the colon: the selector, 12 characters, only a label. Right: the validator, 64 characters, the secret.</p>
        <Table rows={<Row sel={sel} hash={h0} note="the validator itself is not here" />} />
        <p className="u-cap">The table is found by selector. It holds only a hash of the validator, so a copy of the table is not a copy of any cookie.</p>
      </div>
    )
  }
  if (show === "redeem") {
    const steps: [string, string][] = [
      ["1. Right shape?", "12 hex characters, a colon, 64 hex characters. Otherwise refused as malformed."],
      ["2. Known selector?", `${short(sel)} is in the table. Otherwise unknown.`],
      ["3. Hash of the validator equals the stored hash?", `${short(hashValidator(v0))} equals ${short(h0)}: yes. The compare takes the same time wherever they differ.`],
      ["4. Not past its expiry?", "The 30 days were fixed when the cookie was issued."],
      ["5. Then swap and log in", "A new validator, a new row hash, a new 8-hour session."],
    ]
    return (
      <ol className="rm-fig rm-steps-list">
        {steps.map(([a, b]) => <li key={a} className="rm-box"><b>{a}</b><span>{b}</span></li>)}
      </ol>
    )
  }
  if (show === "rotate") {
    return (
      <div className="rm-fig">
        <Box title="Day 0: the cookie issued" tone="key">{`${sel}:${short(v0)}`}</Box>
        <Table rows={<Row sel={sel} hash={h0} />} />
        <Box title="Day 1: used once, the cookie is swapped" tone="key">{`${sel}:${short(v1)}`}</Box>
        <Table rows={<Row sel={sel} hash={h1} note="the selector stays, the hash is new" />} />
        <p className="u-cap">Same selector, new validator. The 30 days do not restart.</p>
      </div>
    )
  }
  if (show === "theft") {
    return (
      <div className="rm-fig">
        <Box title="Day 2: a copy of the day 0 cookie arrives">{`${sel}:${short(v0)}`}</Box>
        <Table rows={<Row sel={sel} hash={h1} note="expects the validator behind this hash" />} />
        <Box title="Verdict" tone="lock">{later.why === "theft" ? "selector known, validator old: theft. The row is deleted." : later.why}</Box>
        <p className="u-cap">Alice&apos;s own newest cookie now finds no row, so she types her password once. The thief is out too.</p>
      </div>
    )
  }
  return (
    <div className="rm-fig rm-scroll">
      <table className="rm-tbl">
        <caption>What a login is worth (this lesson&apos;s policy: password typed in the last {FRESH / 60} minutes)</caption>
        <thead><tr><th scope="col">Action</th><th scope="col">Login came from</th><th scope="col">Decision</th></tr></thead>
        <tbody>
          {reauth.map(([a, v, age], i) => (
            <tr key={i}><td>{a}{SENSITIVE.includes(a) ? " (sensitive)" : ""}</td><td>{v === "remember" ? "the remember cookie" : `a password ${age / 60} minutes ago`}</td><td className="is-bad">{allowed(a, v, age)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function RememberScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
