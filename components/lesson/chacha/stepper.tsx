"use client"
// ChaCha20 on the generic step player: the state of RFC 8439 section 2.4.2 through setup, 20 rounds, the final addition and the XOR.
import { useMemo } from "react"
import { RFC, roundQrs, roundStates, serialize, setup, text, word } from "@/lib/chacha"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { CcGrid, START_TONES } from "./grid"
import "./cc.css"

const hx = (b: number) => b.toString(16).padStart(2, "0")

export function ChaStepper({ listings, checkedLabel }: { listings: CodeListing[]; checkedLabel?: string }) {
  const steps = useMemo<PlayerStep[]>(() => {
    const start = setup(RFC.key, 1, RFC.encNonce)
    const states = roundStates(start)
    const final = states[20].map((w, i) => (w + start[i]) >>> 0)
    const stream = serialize(final)
    const msg = text("Ladies and Gentl")
    const lock = msg.map((b, i) => b ^ stream[i])
    const out: PlayerStep[] = [
      {
        title: "The starting state", region: "state",
        figure: <CcGrid words={start} label="Starting state" tones={START_TONES} />,
        text: <p>Sixteen 32-bit words in a 4×4 grid. Row 0 is four fixed constants. Rows 1 and 2 are the key, row 3 starts with the counter (1) and then the nonce. Words are shown as eight hex digits and read from the bytes little-endian, so the key bytes 00 01 02 03 make 03020100.</p>,
      },
    ]
    for (let r = 1; r <= 20; r++) {
      const col = r % 2 === 1
      const [a, b, c, d] = roundQrs(r)[0]
      out.push({
        title: `Round ${r} · ${col ? "column" : "diagonal"} round`, region: "rounds",
        figure: <CcGrid words={states[r]} label={`State after round ${r}`} hot={[a, b, c, d]} />,
        text: <p>{col ? "Four quarter-rounds, one down each column." : "Four quarter-rounds, one along each diagonal."} The highlighted words (positions {a}, {b}, {c}, {d}) are the first of the four. All sixteen words have changed. Word 0 went from {word(states[r - 1][0])} to {word(states[r][0])}.</p>,
      })
    }
    out.push(
      {
        title: "Add the starting state back", region: "add",
        figure: <CcGrid words={final} label="State after the final addition" tone="key" />,
        text: <p>Each word of the starting state is added to the word in the same place, wrapping at 32 bits. Word 0: {word(states[20][0])} + {word(start[0])} = {word(final[0])}. Without this step, anyone who knows the output could run the twenty rounds backwards.</p>,
      },
      {
        title: "Write the bytes", region: "serialize",
        figure: (
          <div className="cc-bytes cc-key" style={{ width: "100%" }}>
            <p className="cc-label">First 16 keystream bytes</p>
            <ol className="cc-n8" aria-label={`Keystream: ${stream.slice(0, 16).map(hx).join(" ")}`}>{stream.slice(0, 16).map((b, i) => <li key={i} aria-hidden>{hx(b)}</li>)}</ol>
          </div>
        ),
        text: <p>Every word becomes four bytes, lowest byte first. Word 0 is {word(final[0])}, so the first four bytes are {stream.slice(0, 4).map(hx).join(" ")}. All 16 words make 64 bytes of keystream. This is the block from RFC 8439.</p>,
      },
      {
        title: "XOR the message", region: "encrypt",
        figure: (
          <div style={{ display: "grid", gap: "0.75rem", width: "100%" }}>
            <div className="cc-bytes cc-data"><p className="cc-label">Message</p><ol className="cc-n8" aria-label="Message: Ladies and Gentl">{Array.from("Ladies and Gentl", (c, i) => <li key={i} aria-hidden>{c === " " ? "\u00a0" : c}</li>)}</ol></div>
            <div className="cc-bytes cc-lock"><p className="cc-label">Locked, 16 bytes</p><ol className="cc-n8" aria-label={`Locked: ${lock.map(hx).join(" ")}`}>{lock.map((b, i) => <li key={i} aria-hidden>{hx(b)}</li>)}</ol></div>
          </div>
        ),
        text: <p>The message is XORed with the keystream, byte for byte. The first 16 bytes of the standard&apos;s example give {lock.map(hx).join("")}. A longer message uses the next block, with the counter raised by one.</p>,
      },
    )
    return out
  }, [])
  const ticks = [1, 5, 10, 15, 20].map((r) => ({ at: r, label: String(r) }))
  return <StepPlayer label="ChaCha20 step by step" listings={listings} steps={steps} ticks={ticks} checkedLabel={checkedLabel} />
}
