"use client"
// Level 3: the listing on the step player, with Alice's real bytes, a "send it twice" switch and a day you can change.
import { useId, useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { data } from "./data"
import { FieldList } from "./parts"
import "./licfetch.css"

const short = (h: string) => h.slice(0, 16) + "…"
const reason = (cell: string) => cell.split("|")[2]

function Rows({ rows }: { rows: [string, string, ("key" | "locked")?][] }) {
  return (
    <ul className="lf-rows">
      {rows.map(([l, v, tone]) => (
        <li key={l}><span className="lf-l">{l}</span><span className={`mono${tone ? ` lf-${tone}` : ""}`}>{v}</span></li>
      ))}
    </ul>
  )
}

export function LicfetchStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [day, setDay] = useState(3)
  const [twice, setTwice] = useState(false)
  const steps: PlayerStep[] = useMemo(() => {
    const expired = day > data.lastDay
    return [
      {
        title: "Make the keys and the certificate",
        region: "keys",
        figure: (
          <Rows rows={[
            ["vendor public key", short(data.vendorKey)],
            ["alice-01 signing key", short(data.signKey)],
            ["alice-01 encryption key", short(data.encKey)],
            ["certificate", `${data.cert.length / 2} bytes: ${data.deviceId}, the two keys, the vendor's signature`],
          ]} />
        ),
        text: <p>Each key comes from a 32-byte seed, so every run gives the same bytes. The certificate body is the 8-byte device ID and two public keys, 72 bytes. The vendor signs the body, and that 64-byte signature is what a server checks later. A real vendor would do this at the factory, with a key that never leaves it.</p>,
      },
      {
        title: "Write and sign the request",
        region: "request",
        figure: <FieldList kind="request" />,
        text: <p>The device puts the key ID and a nonce in front of its certificate and signs all 168 bytes. The finished request is {data.request.length / 2} bytes. In a browser, the CDM does this, and the page only receives the result.</p>,
      },
      {
        title: "The server checks, then seals",
        region: "server",
        figure: (
          <Rows rows={[
            ["first send", `accepted, response ${data.response.length / 2} bytes`],
            ...(twice ? [["same bytes again", reason(data.matrix.replay.none)] as [string, string]] : []),
            ["one-time key", short(data.eph)],
            ["sealed license", "52 bytes, locked", "locked"],
          ]} />
        ),
        text: (
          <>
            <p>The backend checks the login, then the server runs the checks in order: certificate chain, revocation list, request signature, key ID, nonce. It remembers the nonce only after all of those pass. Then it makes a one-time key pair, works out the secret it shares with the device&apos;s encryption key, turns that into an AES key, seals the license and signs the whole response.</p>
            {twice && <p>You sent the same bytes twice. The second copy carries a nonce the server has already accepted, so it is refused.</p>}
          </>
        ),
      },
      {
        title: "The CDM checks and opens",
        region: "cdm",
        figure: (
          <Rows rows={[
            ["nonce matches the request", "yes"],
            ["server signature", "holds"],
            ["sealed license opens", "yes, this is alice-01"],
            ["today", `day ${day}`],
            ["policy: last day", `day ${data.lastDay}`],
            ["the CDM says", expired ? "license expired" : "key kept inside the CDM; the film plays", expired ? undefined : "key"],
          ]} />
        ),
        text: <p>The CDM compares the nonce with the one it sent, checks the server&apos;s signature, repeats the key agreement with its own private key and tries to open the sealed license. Then it compares today with the last day. Change the day above: from day {data.lastDay + 1} on it refuses, and the key is never released.</p>,
      },
    ]
  }, [day, twice])
  return (
    <StepPlayer
      label="The license exchange, step by step"
      listings={listings}
      steps={steps}
      checkedLabel="Run in all five languages: same bytes, same output. Ed25519, X25519, HKDF-SHA-256 and AES-GCM checked against RFC 8032, RFC 7748, RFC 5869 and NIST test vectors"
      header={
        <div className="lf-ctl">
          <label className="u-field" htmlFor={`${uid}-day`}>
            <span>Today is day</span>
            <input id={`${uid}-day`} type="number" min={0} max={12} step={1} value={day} onChange={(e) => setDay(Math.max(0, Math.min(12, Math.round(Number(e.target.value)) || 0)))} />
          </label>
          <label className="u-toggle">
            <input type="checkbox" checked={twice} onChange={(e) => setTwice(e.target.checked)} />
            <span>Send the same request twice</span>
          </label>
        </div>
      }
    />
  )
}
