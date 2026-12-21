"use client"
// The webauthn listing on the generic step player: the code on the left, the real bytes of the chosen login on the right.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { REASON, SCENARIOS, b64url, CHALLENGE, play, readCounter, rpIdHash, signedBytes, toHex, parseDer, STORED_COUNTER, RP_ID } from "@/lib/passkeys"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./passkeys.css"

function stepsFor(id: string): PlayerStep[] {
  const { a, checks } = play(id)
  const ok = (cid: string) => checks.find((c) => c.id === cid)
  const verdict = (cid: string, good: string) => {
    const c = ok(cid)
    if (!c) return <p>Not reached: an earlier check already failed.</p>
    return <p>{c.ok ? `Passes: ${good}` : `Fails: ${REASON[c.id]}.`} ({c.detail})</p>
  }
  const rows = (items: [string, string][]) => (
    <dl className="pk-kv">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="mono">{v}</dd></div>)}</dl>
  )
  const flags = a.authData[32]
  const sb = signedBytes(a.authData, a.clientDataJSON)
  const der = parseDer(a.signature)
  return [
    { title: "Read the pieces", region: "parse", figure: rows([["authenticator data", `${a.authData.length} bytes`], ["client data JSON", `${a.clientDataJSON.length} characters`]]), text: <><p>The server first checks the lengths, so it never reads a byte that is not there. Then it reads the flags byte (byte 32, 0x{flags.toString(16).padStart(2, "0")}) and the counter (bytes 33 to 36, big-endian: {readCounter(a.authData)}).</p>{verdict("format", "37 bytes or more, and the client data is JSON.")}</> },
    { title: "Check the client data", region: "client", figure: rows([["type", String(JSON.parse(a.clientDataJSON).type)], ["challenge", b64url(CHALLENGE).slice(0, 14) + "…"], ["origin", String(JSON.parse(a.clientDataJSON).origin)]]), text: <><p>The type must say this is a login, the challenge must be the one this server issued, and the origin must be exactly one it expects.</p>{verdict(ok("type")?.ok === false ? "type" : ok("challenge")?.ok === false ? "challenge" : "origin", "type, challenge and origin are all right.")}</> },
    { title: "Check the site hash", region: "site", figure: rows([["first 32 bytes", toHex(a.authData.slice(0, 16)) + "…"], ["SHA-256 of " + RP_ID, toHex(rpIdHash(RP_ID).slice(0, 16)) + "…"]]), text: <><p>The device put the hash of the site ID it signed for in the first 32 bytes. It has to be the hash of our own site ID.</p>{verdict("rpIdHash", "it is our site.")}</> },
    { title: "Check the flags", region: "flags", figure: rows([["flags", `0x${flags.toString(16).padStart(2, "0")}`], ["UP, UV, BE, BS", `${flags & 1}, ${(flags >> 2) & 1}, ${(flags >> 3) & 1}, ${(flags >> 4) & 1}`]]), text: <><p>UP must be 1. This site also requires UV. And BS can only be set when BE is set.</p>{verdict(ok("up")?.ok === false ? "up" : ok("uv")?.ok === false ? "uv" : "backup", "present, verified, backup flags consistent.")}</> },
    { title: "Check the signature", region: "signature", figure: rows([["signed bytes", `${sb.length}: ${a.authData.length} + 32`], ["r", der ? der.r.toString(16).slice(0, 14) + "…" : "not DER"], ["s", der ? der.s.toString(16).slice(0, 14) + "…" : "not DER"]]), text: <><p>The signed bytes are the authenticator data followed by the SHA-256 of the client data. The library checks the signature against the stored public key.</p>{verdict("signature", "the signature fits the stored key.")}</> },
    { title: "Check the counter", region: "counter", figure: rows([["stored", String(STORED_COUNTER)], ["received", String(readCounter(a.authData))]]), text: <><p>If either number is not 0, the new one must be bigger. If both are 0, the device keeps no count, which many synced passkeys do.</p>{verdict("counter", "it went up.")}</> },
    { title: "Try the cases", region: "cases", figure: rows([["accepted", String(checks.every((c) => c.ok))]]), text: <p>The listing ends by running eleven cases: the genuine login and ten that must fail, including short and empty data.</p> },
  ]
}

export function PasskeysStepper({ listings }: { listings: CodeListing[] }) {
  const [id, setId] = useState("none")
  const steps = useMemo(() => stepsFor(id), [id])
  const header = (
    <div className="u-field">
      <label htmlFor="pk-st-s">Change one thing in the login</label>
      <select id="pk-st-s" className="pk-select" value={id} onChange={(e) => setId(e.target.value)}>
        {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
    </div>
  )
  return <StepPlayer label="Check a login, step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: eleven cases checked" />
}
