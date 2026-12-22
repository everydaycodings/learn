"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { ALICE_KEY, ALICE_SECRET, NOW, otpauthUri, timeStep, hotpTrace, toHex, ISSUER } from "@/lib/totp"
import { Cells, Code, Window, hexCells } from "./parts"
import "./tp.css"

const T = hotpTrace(ALICE_KEY, timeStep(NOW))
const STEP = timeStep(NOW)
const picked = [T.offset, T.offset + 1, T.offset + 2, T.offset + 3]

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="tp-row"><p className="tp-lab">{label}</p>{children}</div>
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "time")
    return (
      <div className="tp-fig scr-f">
        <Row label="The clock, in unix seconds"><p className="tp-text num">{NOW}</p></Row>
        <Row label="Divide by 30 and drop the remainder"><p className="tp-text num">{NOW} ÷ 30 = {(NOW / 30).toFixed(2)}, so the step is {STEP}</p></Row>
        <Row label="The step as 8 bytes (hex), biggest byte first"><Cells bytes={T.msg} label="Step as 8 bytes" /></Row>
        <p className="tp-note">Both sides get the same 8 bytes without talking, as long as their clocks agree to within a step or so.</p>
      </div>
    )
  if (show === "hmac")
    return (
      <div className="tp-fig scr-f">
        <Row label="The shared secret, 20 bytes (hex)"><ul className="tp-cells" aria-label="Secret bytes">{hexCells(ALICE_KEY).map((h, i) => <li key={i} className="is-key">{h}</li>)}</ul></Row>
        <Row label="HMAC-SHA-1 of the 8 step bytes"><Cells bytes={T.digest} label="HMAC output, 20 bytes" /></Row>
        <p className="tp-note">20 bytes that only someone holding the secret can produce. Too long to type, so the next step cuts it down.</p>
      </div>
    )
  if (show === "trunc")
    return (
      <div className="tp-fig scr-f">
        <Row label="The 20 bytes. The dashed one is the last."><Cells bytes={T.digest} pick={picked} last={19} label="HMAC output with four chosen bytes" /></Row>
        <p className="tp-text num">Last byte {hexCells(T.digest)[19]}: its low 4 bits are {T.offset}, so read 4 bytes starting at position {T.offset}.</p>
        <Row label="Those four bytes, top bit cleared"><p className="tp-text num">{hexCells(T.four).join(" ")} → {T.value} (a number below 2,147,483,648, which is 2 to the power 31)</p></Row>
      </div>
    )
  if (show === "code")
    return (
      <div className="tp-fig scr-f">
        <Row label="Keep the last six digits (mod 1,000,000)"><p className="tp-text num">{T.value} mod 1,000,000 = {T.value % 1000000}</p></Row>
        <Row label="Pad with zeros on the left to six characters"><Code code={T.code} /></Row>
        <p className="tp-note">Alice&apos;s code for step {STEP}. A code like 026920 keeps its zero, or the server would see five digits.</p>
      </div>
    )
  if (show === "enrol")
    return (
      <div className="tp-fig scr-f">
        <Row label="1. The server makes 20 random bytes"><p className="tp-text"><span className="tp-secret">{toHex(ALICE_KEY)}</span></p></Row>
        <Row label="2. Written in base32 so a person can read it"><p className="tp-text"><span className="tp-secret">{ALICE_SECRET}</span></p></Row>
        <Row label="3. Wrapped in a link, which the QR code carries"><p className="tp-text">{otpauthUri().split(/(?=[?&])/).flatMap((part, i) => [i ? <wbr key={`w${i}`} /> : null, part])}</p></Row>
        <p className="tp-note">Alice scans it. {ISSUER} turns two-step sign-in on only after she types one correct code from the app.</p>
      </div>
    )
  return (
    <div className="tp-fig scr-f">
      <Row label={`Server at step ${STEP}, window of one step either side, step ${STEP} already used`}><Window serverStep={STEP} used={STEP} /></Row>
      <p className="tp-note">Steps in the window are checked. A code from a step that is already used, or older, is refused, even though it is still inside the window.</p>
    </div>
  )
}

export function TotpScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
