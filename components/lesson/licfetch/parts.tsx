"use client"
// Small shared parts for the license exchange figures: the byte layout of a message, and the lists of checks.
import type { ReactNode } from "react"
import { data } from "./data"

export type Kind = "request" | "response"
export const SIZE = { request: 232, response: 164 }

/** Cumulative offsets of each field of a message, from the layout the library uses. */
export function fields(kind: Kind) {
  let at = 0
  return (data.layout[kind] as unknown as [string, number][]).map(([name, bytes]) => {
    const row = { name, bytes, at, hex: data[kind].slice(at * 2, (at + bytes) * 2) }
    at += bytes
    return row
  })
}

const TONE: Record<string, string> = { "sealed license": "locked" }
const short = (hex: string) => (hex.length > 24 ? hex.slice(0, 16) + "…" : hex)

/** One row per field: its name, its size in bytes with a bar, and the start of its bytes. `mark` lists the names to emphasise. */
export function FieldList({ kind, mark }: { kind: Kind; mark?: string[] }) {
  const total = SIZE[kind]
  return (
    <ol className="lf-fields" aria-label={`Fields of the ${kind}, ${total} bytes`}>
      {fields(kind).map((f) => (
        <li key={f.name} className={`lf-field${mark?.includes(f.name) ? " is-on" : ""}`} data-tone={TONE[f.name] ?? "data"}>
          <span className="lf-fname">{f.name}</span>
          <span className="lf-fsize num">{f.bytes} bytes{TONE[f.name] ? ", locked" : ""}</span>
          <span className="lf-fbar" aria-hidden><span style={{ width: `${Math.max(2, Math.round((f.bytes / total) * 100))}%` }} /></span>
          <span className="lf-fhex mono">{short(f.hex)}</span>
        </li>
      ))}
    </ol>
  )
}

/** A list of checks: where it runs, what it asks, and what it stops. */
export function CheckRows({ rows }: { rows: { id: string; where: string; ask: ReactNode; stops: ReactNode }[] }) {
  return (
    <ol className="lf-checks">
      {rows.map((r, i) => (
        <li key={r.id}>
          <span className="lf-cn num" aria-hidden>{i + 1}</span>
          <span className="lf-cb">
            <b>{r.ask}</b> <span className="lf-where">({r.where})</span>
            <span className="lf-stops">Stops: {r.stops}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

export const SERVER_CHECKS = [
  { id: "chain", where: "server", ask: "Did the vendor sign this certificate?", stops: "a home-made device with its own certificate" },
  { id: "revoked", where: "server", ask: "Is this device on the revocation list?", stops: "a device known to be broken" },
  { id: "request-sig", where: "server", ask: "Does the device signature on the request hold?", stops: "a request edited on the way, and someone using another device's certificate" },
  { id: "kid", where: "server", ask: "Does the server have a key for this key ID?", stops: "a request for a film this server does not serve" },
  { id: "nonce-fresh", where: "server", ask: "Has this nonce been seen?", stops: "a recorded request sent again" },
]
export const CDM_CHECKS = [
  { id: "response-nonce", where: "CDM", ask: "Does the response carry the nonce I sent?", stops: "an old response, or one made for another request" },
  { id: "response-sig", where: "CDM", ask: "Does the server signature hold?", stops: "a response edited or made up on the way" },
  { id: "gcm", where: "CDM", ask: "Does the sealed license open with this device's key?", stops: "a response made for another device" },
  { id: "expiry", where: "CDM", ask: "Is today inside the policy?", stops: "playing after the rental ends" },
]
