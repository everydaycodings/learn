"use client"
// Plain text against sealed bytes: the top bit of every ASCII letter is 0, and a sealed message has no such pattern.
import { MESSAGE, SEAL, fromHex, toBits, toBytes } from "@/lib/stego"
import "./st.css"

const plain = toBytes(MESSAGE)
const sealed = fromHex(SEAL.blob).slice(12, 12 + plain.length) // the ciphertext of the same nine letters, after the 12-byte nonce

const Row = ({ label, bytes, tone }: { label: string; bytes: number[]; tone: "data" | "lock" }) => (
  <div className="st-fig">
    <p className="st-read"><b>{label}</b></p>
    <ul className={`st-chips`} aria-label={`${label}: ${bytes.map((b) => toBits([b]).join("")).join(" ")}`}>
      {bytes.map((b, i) => (
        <li key={i} className={`st-chip${tone === "lock" ? " is-lock" : ""}`}>
          <span>{b}</span>
          <code aria-hidden><em>{toBits([b])[0]}</em>{toBits([b]).slice(1).join("")}</code>
        </li>
      ))}
    </ul>
  </div>
)

export function SealView() {
  return (
    <figure className="st-fig u-panel">
      <Row label="MEET AT 6 as it is: the first bit of every byte is 0" bytes={plain} tone="data" />
      <Row label="The same message sealed with AES-256-GCM: no pattern" bytes={sealed} tone="lock" />
      <figcaption>The first bit of each byte is underlined. Plain text has a rule that shows through. Sealed bytes look like coin flips, which is what the noise in a real photo looks like too.</figcaption>
    </figure>
  )
}
