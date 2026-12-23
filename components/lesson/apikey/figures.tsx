"use client"
// Level 2 figures: the life of one key in eight stops. Every value comes from lib/apikey.ts.
import type { ReactNode } from "react"
import { KeyStore, accepted, hashSecret, hex, makeKey, parseKey, pretend, yearsToTry, SCOPE, ALICE, type KeyLife } from "@/lib/apikey"
import { DEMO, DEMO_ID, KeyParts, demoKey, partsOf, short } from "./parts"
import "./ak.css"

const KEY = demoKey()
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹"
const sci = (x: number) => { const [m, e] = x.toExponential(1).split("e+"); return `${m} × 10${[...e].map((d) => SUP[+d]).join("")}` }

export function CardFig() {
  const s = new KeyStore()
  s.issue(ALICE, "live", DEMO.id, DEMO.secret, [SCOPE], 0, 7776000)
  const r = s.rows.get(DEMO_ID)!
  const rows: [string, ReactNode][] = [
    ["id (public)", <span className="mono" key="a">{r.id}</span>],
    ["hash of the secret", <span className="mono" key="b">{short(r.hash, 16)}</span>],
    ["label", `${r.label} (what the key is for, so people can find it)`],
    ["scopes", `${r.scopes.join(", ")} (what it may do: read invoices, nothing else)`],
    ["created", `second ${r.created}`],
    ["expires", `second ${r.expires} (90 days later, in seconds)`],
    ["last used", "never yet (updated on every accepted request)"],
    ["revoked", "no"],
  ]
  return (
    <div className="ak-scroll">
      <table className="ak-tbl">
        <caption>One row of the server&apos;s table of keys</caption>
        <tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

function LookupFig() {
  const s = new KeyStore()
  s.issue(ALICE, "live", DEMO.id, DEMO.secret, [SCOPE], 0)
  const other = pretend(2)
  const typo = KEY.slice(0, 25) + (KEY[25] === "0" ? "1" : "0") + KEY.slice(26)
  const rev = new KeyStore()
  rev.issue(ALICE, "live", DEMO.id, DEMO.secret, [SCOPE], 0)
  rev.revoke(DEMO_ID)
  const cases: [string, string, () => string][] = [
    ["Alice's key, reading invoices", "ok", () => s.verify(KEY, 10, SCOPE).why],
    ["The same key, one character changed", "checksum", () => s.verify(typo, 10, SCOPE).why],
    ["A well-formed key with an id we never made", "unknown", () => s.verify(makeKey("live", other.id, other.secret), 10, SCOPE).why],
    ["Alice's id, a different secret", "wrong", () => s.verify(makeKey("live", DEMO.id, other.secret), 10, SCOPE).why],
    ["Alice's key, deleting invoices", "scope", () => s.verify(KEY, 10, "invoices:write").why],
    ["Alice's key after it was revoked", "revoked", () => rev.verify(KEY, 10, SCOPE).why],
  ]
  const rows = cases.map(([name, , run]) => {
    const before = s.lookups + rev.lookups
    const why = run()
    return { name, why, asked: s.lookups + rev.lookups - before }
  })
  return (
    <div className="ak-scroll">
      <table className="ak-tbl">
        <caption>Six requests and what the server says (inside it)</caption>
        <thead><tr><th scope="col">Request</th><th scope="col">Answer</th><th scope="col">Table asked?</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td className={r.why === "ok" ? "" : "is-bad"}>{r.why === "ok" ? "accepted" : `refused: ${r.why}`}</td><td>{r.asked ? "yes" : "no"}</td></tr>)}</tbody>
      </table>
      <p className="ak-note">To the caller, every refusal is the same: 401 Unauthorized, no reason given. The reasons are for your own log.</p>
    </div>
  )
}

function RotateStatic() {
  const keys: KeyLife[] = [{ id: "old", from: 0, until: 200, revoked: false }, { id: "new", from: 100, until: null, revoked: false }]
  const at = [50, 150, 250]
  return (
    <div className="ak-scroll">
      <table className="ak-tbl">
        <caption>Which of the program&apos;s keys work</caption>
        <thead><tr><th scope="col">Time</th><th scope="col">What happens</th><th scope="col">Keys that work</th></tr></thead>
        <tbody>
          <tr><td className="num">{at[0]}</td><td>Only the old key exists.</td><td>{accepted(keys, at[0]).join(", ")}</td></tr>
          <tr><td className="num">100</td><td>Make the new key. Give it to the program. The old one still works.</td><td>{accepted(keys, 100).join(", ")}</td></tr>
          <tr><td className="num">{at[1]}</td><td>The program is switching over, server by server. Either key is fine.</td><td>{accepted(keys, at[1]).join(", ")}</td></tr>
          <tr><td className="num">200</td><td>The old key reaches its end time.</td><td>{accepted(keys, 200).join(", ")}</td></tr>
          <tr><td className="num">{at[2]}</td><td>Only the new key works. Nothing was ever down.</td><td>{accepted(keys, at[2]).join(", ")}</td></tr>
        </tbody>
      </table>
    </div>
  )
}

export function Figure({ show }: { show: string; cycle: boolean }) {
  const secretBits = 160
  if (show === "random") {
    return (
      <div className="ak-fig">
        <p className="ak-box ak-box--key"><b>The secret: 20 bytes from the secure random generator, as 40 hex characters</b><span className="mono">{hex(DEMO.secret)}</span></p>
        <ol className="ak-list" aria-label="How long to try every possible secret, at a trillion guesses a second">
          <li className="is-blocked"><b>24 bits: 6 hex characters</b><span>{(2 ** 24).toLocaleString("en-US")} possibilities, all tried in {(2 ** 24 / 1e12 * 1000).toFixed(3)} milliseconds.</span></li>
          <li className="is-works"><b>{secretBits} bits: 40 hex characters</b><span>About {sci(2 ** secretBits)} possibilities, about {sci(yearsToTry(secretBits, 1e12))} years to try them all.</span></li>
        </ol>
        <p className="u-cap">Written out, 2 to the power 160 is a number with 49 digits. A secret made by a person or by an ordinary random function would give the attacker far fewer to try.</p>
      </div>
    )
  }
  if (show === "format") {
    return (
      <div className="ak-fig">
        <KeyParts parts={partsOf()} />
        <p className="ak-joined mono">{KEY}</p>
        <p className="u-cap">Five pieces joined by underscores: {KEY.length} characters. Only the secret is secret. The rest can be read by anyone who sees the key, and that is the point.</p>
      </div>
    )
  }
  if (show === "check") {
    const p = parseKey(KEY)
    const body = KEY.slice(0, KEY.lastIndexOf("_"))
    const typo = KEY.slice(0, 25) + (KEY[25] === "0" ? "1" : "0") + KEY.slice(26)
    const q = parseKey(typo)
    return (
      <div className="ak-fig">
        <p className="ak-box"><b>Checksum of the text before the last underscore</b><span className="mono">{short(body, 30)} gives {p.ok ? p.check : "?"}</span></p>
        <p className="ak-box"><b>Same key, the character at position 26 changed</b><span className="mono">{short(typo, 30)}</span><span>{q.ok ? "accepted" : `refused: ${q.why}`}</span></p>
        <ul className="ak-list" aria-label="GitHub's token format, from its engineering blog, next to this lesson's">
          <li><b>GitHub</b><span>Prefix <code>ghp_</code> (personal), <code>gho_</code>, <code>ghu_</code>, <code>ghs_</code>, <code>ghr_</code>. Random part in letters and digits (62 symbols): the blog counts 178 bits for 30 characters. Checksum: CRC-32, last 6 characters, base 62.</span></li>
          <li><b>This lesson</b><span>Prefix <code>exa_live_</code>. Random part in hex: 160 bits. Checksum: CRC-32, last 8 characters, hex.</span></li>
        </ul>
      </div>
    )
  }
  if (show === "store") {
    return (
      <div className="ak-fig">
        <p className="ak-box ak-box--key"><b>Shown to Alice once, then forgotten by the server</b><span className="mono">{KEY}</span></p>
        <p className="ak-box"><b>What the server writes down</b><span className="mono">id {DEMO_ID}</span><span className="mono">hash {short(hashSecret(hex(DEMO.secret)), 24)}</span></p>
        <p className="u-cap">The hash is SHA-256 of the 40-character secret part, as 64 hex characters. The whole row is on the next stop.</p>
      </div>
    )
  }
  if (show === "lookup") return <LookupFig />
  if (show === "limits") return <CardFig />
  if (show === "rotate") return <RotateStatic />
  return (
    <ol className="ak-list">
      <li className="is-works"><b>1. Revoke it</b><span>One flag on its row. The next request with it is refused.</span></li>
      <li className="is-works"><b>2. Hand out the replacement</b><span>Make a new key for the same program so it keeps running.</span></li>
      <li className="is-works"><b>3. Look at the log</b><span>The row says when the key was last used. Compare that and the request log with what your own programs did.</span></li>
      <li className="is-blocked"><b>4. Clean up the source</b><span>Remove the key from the code. Rewriting history comes last: copies in forks and clones stay.</span></li>
    </ol>
  )
}
