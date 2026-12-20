"use client"
// The one-time pad listing on the generic step player. Each step shows the real values the code prints.
import type { ReactNode } from "react"
import { EXAMPLE, PAD, encrypt, keyFor, leak, show, text, toHex, xor } from "@/lib/otp"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Op, Row, bits, hx } from "./parts"

const M = text(EXAMPLE.message), O = text(EXAMPLE.other)
const C = encrypt(M, EXAMPLE.pad)!
const FAKE = keyFor(C, O)
const BOOK = PAD.slice(0, 24)

function cells(usedTo: number, marks: Record<number, string> = {}) {
  return (
    <ol className="otp-book" aria-label={`Pad book of 24 bytes, the first ${usedTo} used`}>
      {BOOK.slice(0, 24).map((b, i) => (
        <li key={i} className={i < usedTo ? "is-used" : undefined} aria-hidden title={marks[i]}>{i < usedTo ? "·" : hx(b)}</li>
      ))}
    </ol>
  )
}

function steps(): PlayerStep[] {
  const book = (usedTo: number, note: ReactNode) => (
    <div className="otp-fig">
      {cells(usedTo)}
      <p className="u-cap">{note}</p>
    </div>
  )
  const x = leak(encrypt(M, EXAMPLE.pad)!, encrypt(O, EXAMPLE.pad)!)
  return [
    {
      title: "XOR and refuse a short key",
      region: "xor",
      figure: (
        <div className="otp-fig">
          <pre className="otp-bits" aria-label={`${bits(M[0])} XOR ${bits(EXAMPLE.pad[0])} = ${bits(C[0])}`}>{`A   ${hx(M[0])}  ${bits(M[0])}\npad ${hx(EXAMPLE.pad[0])}  ${bits(EXAMPLE.pad[0])}\n    ${hx(C[0])}  ${bits(C[0])}`}</pre>
          <p className="u-cap">Each byte is XORed with the pad byte in the same position.</p>
        </div>
      ),
      text: <p>xor combines two equal-length lists byte by byte. encrypt first checks that the pad is at least as long as the message, and refuses if it is not. decrypt is the same function, because XOR undoes itself.</p>,
    },
    {
      title: "Lock ATTACK",
      region: "lock",
      figure: (
        <div className="otp-fig">
          <Row label="ATTACK" bytes={M} tone="data" letters={EXAMPLE.message} />
          <Op>⊕</Op>
          <Row label="Pad" bytes={EXAMPLE.pad} tone="key" />
          <Op>=</Op>
          <Row label="Locked" bytes={C} tone="lock" />
        </div>
      ),
      text: <p>The first six pad bytes lock ATTACK into {toHex(C)}. The same call, run on the locked bytes, gives ATTACK back.</p>,
    },
    {
      title: "Find a key for DEFEND",
      region: "fake",
      figure: (
        <div className="otp-fig">
          <Row label="Locked" bytes={C} tone="lock" />
          <Op>⊕ DEFEND</Op>
          <Row label="Key that proves DEFEND" bytes={FAKE} tone="key" />
        </div>
      ),
      text: <p>XOR the ciphertext with the message you want and you have a key that opens it to that message. This is why the locked bytes alone prove nothing.</p>,
    },
    {
      title: "A short key is refused",
      region: "short",
      figure: (
        <div className="otp-fig">
          <Row label="Message: 6 bytes" bytes={M} tone="data" letters={EXAMPLE.message} />
          <Row label="Pad: only 3 bytes" bytes={EXAMPLE.pad.slice(0, 3)} tone="key" />
          <p className="u-cap">Result: refused. The key would have to repeat.</p>
        </div>
      ),
      text: <p>Three pad bytes cannot cover six letters, so encrypt refuses. It does not lock part of the message, and it does not repeat the key.</p>,
    },
    {
      title: "The pad book",
      region: "book",
      figure: book(0, "24 pad bytes, none used yet. Each byte can be taken once."),
      text: <p>The book keeps a flag per byte. take checks that the whole range is unused before it changes anything, then marks and wipes those bytes. seal always takes the first unused bytes and reports where they were.</p>,
    },
    {
      title: "Send two messages",
      region: "send",
      figure: book(12, "ATTACK used bytes 0 to 5, DEFEND used 6 to 11. 12 bytes are left. Opening offset 0 a second time is refused."),
      text: <p>Alice seals ATTACK at offset 0 and DEFEND at offset 6. Bob burns the same bytes on his copy to open them. Trying to open offset 0 a second time is refused, so no pad byte is ever used twice.</p>,
    },
    {
      title: "What reuse costs",
      region: "reuse",
      figure: (
        <div className="otp-fig">
          <Row label="c1 ⊕ c2, with the same pad" bytes={x} tone="data" />
          <Row label="ATTACK ⊕ DEFEND" bytes={xor(M, O)} tone="data" />
          <p className="u-cap">The two rows are equal. Knowing ATTACK, XOR it in and you read {show(xor(x, M))}.</p>
        </div>
      ),
      text: <p>The mistake the book prevents. Lock two messages with the same pad bytes and the pad cancels, leaving the two messages XORed together. One known message gives the other.</p>,
    },
  ]
}

const STEPS = steps()

export function OtpStepper({ listings }: { listings: CodeListing[] }) {
  return <StepPlayer label="The one-time pad step by step" listings={listings} steps={STEPS} checkedLabel="Run here: the same output in every language" />
}
