"use client"
// Level 2 figures: the registration options, the bytes that come back, the checks, the two ways to start a sign-in, the sign-in checks, the counter, autofill.
// Every value comes from lib/passkeyapp.ts.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { Lines } from "./lines"
import {
  ALICE_HANDLE, ARRIVES, LAPTOP_ID, LAPTOP_PUB, REG_CHALLENGE, coseKey, counterSignal, freshDb, makeAssertion, registrationOptions, regAuthData, sampleRegistration,
  signIn, UP, UV, AT,
} from "@/lib/passkeyapp"
import "./px.css"

const Tbl = ({ caption, head, rows }: { caption: string; head: string[]; rows: ReactNode[][] }) => (
  <div className="px-scroll">
    <table className="px-tbl">
      <caption>{caption}</caption>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><th scope="row">{r[0]}</th>{r.slice(1).map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
)
const short = (s: string, n = 10) => s.slice(0, n) + "…"
const opt = registrationOptions(REG_CHALLENGE, ALICE_HANDLE, [])
const AD = regAuthData("example.com", UP | UV | AT, 0, LAPTOP_ID, coseKey(LAPTOP_PUB))
const SEGS: [string, number, string, boolean?][] = [
  ["rpIdHash", 32, "SHA-256 of example.com"],
  ["flags", 1, "0x45: UP, UV, AT"],
  ["counter", 4, "0 at the start"],
  ["AAGUID", 16, "model of the device, or zeros"],
  ["id length", 2, "16"],
  ["credential id", 16, "98ae1783…"],
  ["public key", 77, "COSE form, P-256", true],
]
const COUNTER_CASES: [number, number][] = [[7, 8], [0, 0], [8, 8], [8, 3], [0, 5], [5, 0]]
const WHAT: Record<string, string> = { advanced: "Normal. Store the new value.", "keeps none": "Normal for many synced passkeys. Nothing to compare.", "went back": "A signal, not proof. Accept, flag, tell Alice; keep the highest value." }

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "options") {
    return (
      <div className="px-fig">
        <Tbl
          caption="What example.com sends to start a registration"
          head={["Field", "Value", "Why"]}
          rows={[
            ["challenge", <span key="c" className="mono">{short(opt.challenge)}</span>, "32 random bytes, used once"],
            ["rp.id", <span key="r" className="mono">{opt.rp.id}</span>, "the RP ID: where the passkey works"],
            ["user.id", <span key="u" className="mono">{short(opt.user.id)}</span>, "64 random bytes: the user handle"],
            ["user.name", <span key="n" className="mono">{opt.user.name}</span>, "shown on screen only"],
            ["pubKeyCredParams", <span key="p" className="mono">{opt.pubKeyCredParams.map((p) => p.alg).join(", ")}</span>, "algorithms we can check"],
            ["excludeCredentials", <span key="e" className="mono">{opt.excludeCredentials.length} so far</span>, "passkeys she already has here"],
            ["residentKey", <span key="k" className="mono">{opt.authenticatorSelection.residentKey}</span>, "make a discoverable passkey"],
            ["userVerification", <span key="v" className="mono">{opt.authenticatorSelection.userVerification}</span>, "fingerprint, face or PIN"],
            ["attestation", <span key="a" className="mono">{opt.attestation}</span>, "do not ask for the device model"],
          ]}
        />
      </div>
    )
  }
  if (show === "response") {
    return (
      <div className="px-fig">
        <ul className="px-segs" aria-label={`Registration authenticator data, ${AD.length} bytes`}>
          {SEGS.map(([name, n, note, key]) => (
            <li key={name} className={key ? "is-key" : ""}><b>{name}</b><span className="num">{n} bytes</span><span>{note}</span></li>
          ))}
        </ul>
        <p className="u-cap">Together {AD.length} bytes. The browser also sends <code>clientDataJSON</code>: the type, the challenge, the origin.</p>
      </div>
    )
  }
  if (show === "regchecks") {
    const r = sampleRegistration()
    return (
      <div className="px-fig">
        <Lines lines={r.lines} label="Checks on Alice's registration" />
        <p className="u-verdict" role="status">{r.record ? `All ${r.lines.length} pass: store the record.` : "Rejected."}</p>
      </div>
    )
  }
  if (show === "start") {
    return (
      <div className="px-fig">
        <Tbl
          caption="Two ways to start a sign-in"
          head={["", "Username first", "Discoverable (no username)"]}
          rows={[
            ["The server knows", "who is signing in", "nothing yet"],
            ["allowCredentials", "Alice's credential ids", "empty list"],
            ["The answer's userHandle", "may be missing", "must be there"],
            ["The server finds the account by", "the username, then checks the id", "the user handle, then checks the id"],
          ]}
        />
      </div>
    )
  }
  if (show === "assert") {
    const r = signIn(freshDb(), "s1", ARRIVES, makeAssertion())
    return (
      <div className="px-fig">
        <Lines lines={r.lines} label="Checks on Alice's sign-in" />
        <p className="u-verdict" role="status">{r.verdict}</p>
      </div>
    )
  }
  if (show === "counter") {
    return (
      <div className="px-fig">
        <Tbl
          caption="The sign counter, stored value then received value"
          head={["Stored, received", "Result", "What we do"]}
          rows={COUNTER_CASES.map(([s, g]) => [<span key={s + "-" + g} className="num">{s}, {g}</span>, counterSignal(s, g), WHAT[counterSignal(s, g)]])}
        />
      </div>
    )
  }
  return (
    <div className="px-fig">
      <pre className="px-pre mono">{`<input name="username" autocomplete="username webauthn">

navigator.credentials.get({
  mediation: "conditional",
  publicKey: { challenge, rpId: "example.com",
               userVerification: "required" }
})`}</pre>
      <p className="u-cap">The page asks once, and the browser keeps the request open until Alice picks a passkey from the username box.</p>
    </div>
  )
}

export function PasskeyScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
