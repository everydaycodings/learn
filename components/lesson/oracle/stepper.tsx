"use client"
// The safe receiver on the generic step player: keys, the tag, sealing, the order of opening, and the damaged inputs.
import { useMemo } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { DAMAGE, IV, KEY, MESSAGE_TEXT, failureReplies, padLength, sealEtM, toHex } from "@/lib/oracle"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./oracle.css"

const ORDER = ["Check the length", "Check the tag", "Decrypt", "Check the padding", "Give the message"]

export function OracleStepper({ listings }: { listings: CodeListing[] }) {
  const steps: PlayerStep[] = useMemo(() => {
    const w = sealEtM()
    const n = padLength(MESSAGE_TEXT.length)
    return [
      {
        title: "Two keys and an IV",
        region: "keys",
        figure: (
          <div className="oracle-stp">
            <p><span className="oracle-stp-l">encryption key</span><span className="mono oracle-hex">{toHex(KEY)}</span></p>
            <p><span className="oracle-stp-l">IV</span><span className="mono oracle-hex">{toHex(IV)}</span></p>
          </div>
        ),
        text: <p>Encryption and the tag use different keys. The IV is fixed here so the output can be checked. A real sender picks a fresh random IV for every message.</p>,
      },
      {
        title: "The tag covers what is sent",
        region: "tag",
        figure: (
          <div className="oracle-stp">
            <p><span className="oracle-stp-l">tag</span><span className="mono oracle-hex">{toHex(w.tag)}</span></p>
          </div>
        ),
        text: <p>HMAC-SHA-256 over the IV followed by the ciphertext: 32 bytes. Because the IV is inside, flipping a bit of the IV breaks the tag too.</p>,
      },
      {
        title: "Pad, encrypt, then tag",
        region: "seal",
        figure: (
          <div className="oracle-stp">
            <p><span className="oracle-stp-l">message</span><span className="mono">{MESSAGE_TEXT}</span> + {n} padding bytes of value {n}</p>
            <p><span className="oracle-stp-l">ciphertext</span><span className="mono oracle-hex">{toHex(w.ct)}</span></p>
          </div>
        ),
        text: <p>{MESSAGE_TEXT.length} bytes of message plus {n} bytes of padding fill one block of 16. The tag is made from the ciphertext after encryption.</p>,
      },
      {
        title: "Open in this order",
        region: "open",
        figure: (
          <ol className="oracle-steps" aria-label="Order of work when opening a message">
            {ORDER.map((x, i) => <li key={x} className={i === 1 ? "is-on" : ""}>{i + 1}. {x}</li>)}
          </ol>
        ),
        text: <p>Any failure at steps 1, 2 or 4 gives the same reply, &ldquo;invalid message&rdquo;. Steps 3 and 4 run only after the tag has passed, so a message made by an attacker never reaches the cipher or the padding check.</p>,
      },
      {
        title: "Damaged inputs",
        region: "cases",
        figure: (
          <div className="oracle-stp">
            <p><b className="num">{DAMAGE.length - 1}</b> kinds of damage in the model, <b className="num">{failureReplies("etm").length}</b> failure reply: &ldquo;{failureReplies("etm")[0]}&rdquo;.</p>
          </div>
        ),
        text: <p>The program feeds the receiver seven damaged inputs: a flipped bit in the ciphertext, a flipped bit in the IV, a short tag, nothing, a ragged length, no blocks at all and a sender who tagged broken padding. All seven print the same words.</p>,
      },
    ]
  }, [])
  return <StepPlayer label="A receiver that checks the tag first" listings={listings} steps={steps} checkedLabel="Compiled and run in all five languages; the output matches. The AES-CBC and HMAC-SHA-256 calls are the platform libraries, and the model in lib/oracle.ts is checked against node:crypto." />
}
