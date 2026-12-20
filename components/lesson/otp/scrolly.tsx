"use client"
// The figure for the level 2 scrolly. `show` is one of: lock, undo, bit, every, four, length.
import type { ReactNode } from "react"
import { EXAMPLE, PAD, encrypt, keyFor, text, toHex } from "@/lib/otp"
import { Scrolly, useCycle } from "../scrolly"
import { Row, bits, group, hx } from "./parts"

const M = text(EXAMPLE.message)
const C = encrypt(M, EXAMPLE.pad)!
const EVERY = [EXAMPLE.message, EXAMPLE.other, "RETIRE"]

function BitLine({ label, v, strong }: { label: string; v: number; strong?: boolean }) {
  return <>{label.padEnd(12)}{hx(v)}  <span className={strong ? "otp-b-lock" : undefined}>{bits(v)}</span>{"\n"}</>
}

function Fig({ show, cycle }: { show: string; cycle: boolean }) {
  const bit = useCycle(2, 2200, cycle && show === "bit")
  const who = useCycle(EVERY.length, 2200, cycle && show === "every")
  let body: ReactNode
  if (show === "lock" || show === "undo") {
    const lock = show === "lock"
    body = (
      <>
        {lock ? <Row label="Message" bytes={M} tone="data" letters={EXAMPLE.message} hot={[0]} /> : <Row label="Locked message" bytes={C} tone="lock" hot={[0]} />}
        <Row label="⊕ Pad bytes" bytes={EXAMPLE.pad} tone="key" hot={[0]} />
        {lock ? <Row label="= Locked message" bytes={C} tone="lock" hot={[0]} /> : <Row label="= Message again" bytes={M} tone="data" letters={EXAMPLE.message} hot={[0]} />}
        <pre className="otp-bits" aria-label={`First byte in bits: ${bits(lock ? M[0] : C[0])} XOR ${bits(EXAMPLE.pad[0])} = ${bits(lock ? C[0] : M[0])}`}>
          <BitLine label={lock ? "A  (41)" : "locked"} v={lock ? M[0] : C[0]} />
          <BitLine label="pad" v={EXAMPLE.pad[0]} />
          <BitLine label={lock ? "locked" : "A  (41)"} v={lock ? C[0] : M[0]} strong />
        </pre>
      </>
    )
  } else if (show === "bit") {
    const rows = [[0, 0], [0, 1], [1, 0], [1, 1]]
    body = (
      <>
        <table className="otp-table">
          <caption>Locked bit = message bit ⊕ key bit. The locked bit seen is {bit}.</caption>
          <thead><tr><th scope="col">message bit</th><th scope="col">key bit</th><th scope="col">locked bit</th></tr></thead>
          <tbody>
            {rows.map(([m, k]) => (
              <tr key={`${m}${k}`} className={(m ^ k) === bit ? "is-hit" : undefined}>
                <td>{m}</td><td>{k}</td><td className="otp-c">{m ^ k}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="otp-read">Locked bit {bit}: either the message bit was 0 and the key bit {bit}, or it was 1 and the key bit {1 - bit}. A fair coin picked the key bit, so the two are equally likely.</p>
      </>
    )
  } else if (show === "every") {
    const w = EVERY[who]
    body = (
      <>
        <Row label="Locked message" bytes={C} tone="lock" />
        <Row label={`⊕ The key that gives ${w}`} bytes={keyFor(C, text(w))} tone="key" />
        <Row label="= Opens to" bytes={text(w)} tone="data" letters={w} />
        <p className="otp-read">{group(256 ** 6)} keys, one for each of the {group(256 ** 6)} six-byte messages.</p>
      </>
    )
  } else if (show === "four") {
    body = (
      <ol className="otp-states">
        {[["1", "Uniformly random: every byte value equally likely, picked independently"], ["2", "As long as the message"], ["3", "Known only to the two people"], ["4", "Used once, never again"]].map(([n, t]) => (
          <li key={n}><span>{n}</span><span>{t}</span></li>
        ))}
      </ol>
    )
  } else {
    const yes = encrypt(text("YES"), PAD)!, no = encrypt(text("NO"), PAD)!
    body = (
      <>
        <Row label="YES, locked: 3 bytes" bytes={yes} tone="lock" />
        <Row label="NO, locked: 2 bytes" bytes={no} tone="lock" />
        <p className="otp-read">The locked bytes {toHex(yes)} and {toHex(no)} hide the letters but not the length. An observer learns which answer was sent.</p>
      </>
    )
  }
  const caption: Record<string, string> = { lock: "Locking ATTACK byte by byte", undo: "Unlocking: the same XOR", bit: "One bit, with a random key bit", every: "One ciphertext, many messages", four: "Four conditions", length: "What the locked message still shows" }
  return (
    <figure className="scr-f otp-fig" role="group" aria-label={caption[show]}>
      <figcaption>{caption[show]}</figcaption>
      {body}
    </figure>
  )
}

export const OtpScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={Fig}>{children}</Scrolly>
