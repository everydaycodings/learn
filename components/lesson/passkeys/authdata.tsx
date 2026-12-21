"use client"
// The byte layout of authenticator data: 32 bytes of site hash, 1 byte of flags, 4 bytes of counter. Flip the flags and set the counter.
import { useId, useState } from "react"
import { BE, BS, RP_ID, UP, UV, authData, readCounter, toHex } from "@/lib/passkeys"
import "./passkeys.css"

const FLAGS: { bit: number; name: string; label: string }[] = [
  { bit: UP, name: "UP", label: "UP, user present: someone touched the device" },
  { bit: UV, name: "UV", label: "UV, user verified: fingerprint, face or PIN checked" },
  { bit: BE, name: "BE", label: "BE, backup eligible: the key may be synced" },
  { bit: BS, name: "BS", label: "BS, backed up: the key is synced now" },
]
const BITS = [7, 6, 5, 4, 3, 2, 1, 0]
const BIT_NAME: Record<number, string> = { 0: "UP", 2: "UV", 3: "BE", 4: "BS", 6: "AT", 7: "ED" }

export function AuthDataFigure() {
  const uid = useId()
  const [flags, setFlags] = useState(UP | UV | BE | BS)
  const [text, setText] = useState("8")
  const ok = /^\d+$/.test(text) && +text <= 4294967295
  const n = ok ? +text : 8
  const a = authData(RP_ID, flags, n)
  const hash = toHex(a.slice(0, 32))
  const impossible = !!(flags & BS) && !(flags & BE)
  const toggle = (bit: number) => (e: React.ChangeEvent<HTMLInputElement>) => setFlags(e.target.checked ? flags | bit : flags & ~bit)
  return (
    <section className="pk-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Authenticator data, byte by byte</p>
      <p className="pk-bytes mono" aria-label={`The 37 bytes: ${toHex(a)}`}>
        <span className="pk-seg is-hash">{hash.slice(0, 16)}… 32 bytes</span>
        <span className="pk-seg is-flags">{toHex([a[32]])}</span>
        <span className="pk-seg is-count">{toHex(a.slice(33))}</span>
      </p>
      <p className="pk-note">Left to right: the hash of the site ID {RP_ID} (SHA-256, 32 bytes, first 8 shown), the flags byte, and the counter in 4 bytes, biggest byte first.</p>
      <div className="pk-bits" role="img" aria-label={`The eight bits of the flags byte, from bit 7 down to bit 0: ${BITS.map((b) => `${BIT_NAME[b] ?? "unused"} ${flags & (1 << b) ? 1 : 0}`).join(", ")}`}>
        {BITS.map((b) => (
          <span key={b} className={flags & (1 << b) ? "is-on" : undefined}><b>{flags & (1 << b) ? 1 : 0}</b>{BIT_NAME[b] ?? "unused"}</span>
        ))}
      </div>
      <div className="pk-grid is-2">
        <fieldset className="pk-card">
          <legend className="u-cap">Flags</legend>
          {FLAGS.map((f) => (
            <label key={f.name} className="u-toggle"><input type="checkbox" checked={!!(flags & f.bit)} onChange={toggle(f.bit)} /> {f.label}</label>
          ))}
        </fieldset>
        <div className="pk-card">
          <div className="u-field">
            <label htmlFor={`${uid}-c`}>Counter (0 to 4294967295)</label>
            <input id={`${uid}-c`} className="mono" inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" aria-invalid={!ok} aria-describedby={ok ? undefined : `${uid}-e`} />
            {!ok && <p id={`${uid}-e`} className="u-err" role="alert">Enter a whole number from 0 to 4294967295. The figure keeps showing {n}.</p>}
          </div>
          <p className="pk-note">As bytes: <span className="mono">{toHex(a.slice(33))}</span>. Read back: {readCounter(a)}.</p>
        </div>
      </div>
      <p className="pk-verdict" role="status" aria-live="polite">
        {impossible ? "BS is set but BE is not. A key cannot be backed up if it may not be backed up, so a server refuses this byte." : `The flags byte is 0x${flags.toString(16).padStart(2, "0")}${flags & BE ? (flags & BS ? ": a synced passkey." : ": a passkey that may be synced, not synced yet.") : ": a key bound to this one device."}`}
      </p>
    </section>
  )
}
