"use client"
// The webauthn-flow listing on the generic step player: each step shows what the server decided at that check, for a sign-in you can change.
import { useId, useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Lines } from "./lines"
import { SCENARIOS, readCounter, toHex, makeAssertion, type Line } from "@/lib/passkeyapp"
import "./px.css"

const PICK = ["none", "replay", "origin", "rp", "handle", "old", "uv", "key", "counter"].map((id) => SCENARIOS.find((s) => s.id === id)!)

export function FlowStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [pick, setPick] = useState(0)
  const steps: PlayerStep[] = useMemo(() => {
    const sc = PICK[pick]
    const r = sc.run()
    const a = makeAssertion()
    const names = (...n: string[]): Line[] => r.lines.filter((l) => n.includes(l.name))
    const fig = (...n: string[]) => {
      const ls = names(...n)
      return ls.length ? <Lines lines={ls} label={`Result of ${n.join(" and ")}`} /> : <p className="px-note" role="status">Not reached: an earlier check already rejected this sign-in.</p>
    }
    return [
      {
        title: "Find the passkey and the account", region: "lookup", figure: <div className="px-fig">{fig("credential", "user handle")}<p className="u-cap">{sc.what}</p></div>,
        text: <p>The credential id picks which stored public key to use. The user handle must belong to the same account. With no username typed, the handle is how we learn who is signing in.</p>,
      },
      {
        title: "Look at the sizes first", region: "parse",
        figure: <div className="px-fig"><p className="px-box"><b>authenticator data in this answer</b><span className="mono">{a.authData.length} bytes, flags 0x{a.authData[32].toString(16).padStart(2, "0")}, counter {readCounter(a.authData)}</span></p><p className="px-box"><b>what the signature covers</b><span className="mono">{a.authData.length + 32} bytes: {a.authData.length} + the 32-byte SHA-256 of the client data</span></p></div>,
        text: <p>Before indexing anything, check that the data is long enough. The counter is the last four of the 37 bytes, most significant byte first.</p>,
      },
      {
        title: "The type, and a challenge used once", region: "challenge", figure: fig("type", "challenge"),
        text: <p>The type says this was a sign-in answer. The challenge must be one this server issued to this browser, not used before, and not older than two minutes. It is burned on first sight, even if a later check fails.</p>,
      },
      {
        title: "The origin, exactly", region: "origin", figure: fig("origin"),
        text: <p>The browser wrote the page&apos;s address into the signed data. It must be on our own list, compared as whole text. A page on example.com&apos;s name that is not on the list is refused too.</p>,
      },
      {
        title: "The RP ID hash", region: "site", figure: fig("rpIdHash"),
        text: <p>The first 32 bytes must be the SHA-256 of example.com. A passkey made for another RP ID gives another hash.</p>,
      },
      {
        title: "Present, verified, same kind of passkey", region: "flags", figure: fig("flags"),
        text: <p>UP says someone touched the device. UV says it checked a fingerprint, face or PIN, which we require. BE must match what we stored at registration.</p>,
      },
      {
        title: "The signature", region: "signature", figure: <div className="px-fig">{fig("signature")}<p className="px-box"><b>signature (DER)</b><span className="mono">{toHex(a.signature).slice(0, 36)}…</span></p></div>,
        text: <p>The stored public key checks a signature over the authenticator data followed by the SHA-256 of the client data. The mathematics is the same as in the cryptography lesson.</p>,
      },
      {
        title: "The counter, as a signal", region: "counter", figure: fig("counter"),
        text: <p>If either number is not zero, the new counter should be higher. When it is not, we still accept, flag the sign-in and keep the highest value seen: it is a warning, not proof.</p>,
      },
    ]
  }, [pick])
  const header = (
    <div className="u-field">
      <label htmlFor={`${uid}-pick`}>What goes wrong with Alice&apos;s sign-in</label>
      <select id={`${uid}-pick`} value={pick} onChange={(e) => setPick(+e.target.value)}>
        {PICK.map((s, i) => <option key={s.id} value={i}>{s.label}</option>)}
      </select>
    </div>
  )
  return <StepPlayer label="A passkey sign-in, check by check" listings={listings} steps={steps} header={header} checkedLabel="Run here in all five languages with the same output: Alice's sign-in checked with a real P-256 signature, plus fifteen more cases, each rejected, accepted or flagged" />
}
