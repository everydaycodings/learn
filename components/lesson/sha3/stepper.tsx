"use client"
// SHA3-256 on the generic step player: type a short message, then watch the padding, the soak, each of the 24 rounds and the squeeze.
import { useId, useMemo, useState } from "react"
import { WarningCircle } from "@phosphor-icons/react"
import { fromText, popcount, toHex, trace, type Lanes } from "@/lib/sha3"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Tiles } from "./tiles"
import "./sha3.css"

const MAX = 135 // the longest message that still fits in one block
const byteLen = (s: string) => fromText(s).length
const h2 = (n: number) => n.toString(16).padStart(2, "0")
const diff = (a: Lanes, b: Lanes) => a.reduce((n, l, i) => n + popcount(l ^ b[i]), 0)

function PadBytes({ msg, padded }: { msg: number[]; padded: number[] }) {
  const n = msg.length, shared = padded.length - n === 1, zeros = padded.length - n - 2
  return (
    <div className="s3-bytes" role="img" aria-label={`Padded block of ${padded.length} bytes: the message, then ${h2(padded[n])}${shared ? "" : `, ${zeros} zeros, then ${h2(padded.at(-1)!)}`}`}>
      {msg.map((b, i) => <span key={i} className="s3-by is-msg">{h2(b)}</span>)}
      <span className="s3-by is-mark">{h2(padded[n])}</span>
      {!shared && <><span className="s3-by is-dots">{zeros} zero{zeros === 1 ? "" : "s"}</span><span className="s3-by is-mark">80</span></>}
    </div>
  )
}

export function Sha3Stepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [text, setText] = useState("abc")
  const [run, setRun] = useState("abc")
  const tooLong = byteLen(text) > MAX
  const msg = useMemo(() => fromText(run), [run])
  const tr = useMemo(() => trace(msg, 136, 0x06, 32), [msg])
  const blk = tr.blocks[0]

  const steps: PlayerStep[] = useMemo(() => {
    const out: PlayerStep[] = []
    const n = msg.length
    out.push({ title: "The message", region: "sponge", figure: <div className="s3-bytes">{msg.length ? msg.map((b, i) => <span key={i} className="s3-by is-msg">{h2(b)}</span>) : <span className="s3-by is-dots">empty</span>}</div>, text: <p>{`"${run}" is ${n} byte${n === 1 ? "" : "s"}. The state is 25 lanes of 64 bits, all zero, and the block is 136 bytes.`}</p> })
    out.push({ title: "Padding", region: "sponge", figure: <PadBytes msg={msg} padded={tr.padded} />, text: <p>{n === 135 ? "One byte is left, so the domain bits and the last 1 bit share it: 0x06 | 0x80 = 0x86." : `After the message come 0x06 (the SHA-3 domain bits and the first padding bit), ${134 - n} zero bytes, and a last byte 0x80. The block is now 136 bytes.`}</p> })
    out.push({ title: "Soak", region: "sponge", figure: <Tiles state={blk.absorbed} prev={blk.absorbed.map(() => 0n)} rate={17} label="State after soaking: bits set by the block are blue" />, text: <p>{`The 136 padded bytes are XORed into lanes 0 to 16, least significant byte first. ${blk.absorbed.reduce((c, l) => c + popcount(l), 0)} bits are 1. Lanes 17 to 24, the capacity, are still zero.`}</p> })
    let prev = blk.absorbed
    blk.rounds.forEach((st, r) => {
      const d = diff(st, prev)
      out.push({ title: `Round ${r + 1}`, region: "permute", figure: <Tiles state={st} prev={prev} rate={17} label={`State after round ${r + 1}; ${d} bits differ from the round before`} />, text: <p>{`Theta, rho, pi, chi, iota. ${d} of 1600 bits differ from the state before this round (blue).`}</p> })
      prev = st
    })
    out.push({ title: "Squeeze", region: "sponge", figure: <Tiles state={blk.after} rate={17} outLanes={4} label="Final state: the four lanes with a thick outline are the digest" />, text: <p>{`Read the first 32 bytes, lanes 0 to 3: ${toHex(tr.digest)}. The other 1344 bits are never shown.`}</p> })
    return out
  }, [run, msg, tr, blk])

  const header = (
    <div className="u-field sp-wide">
      <label htmlFor={`${uid}-m`}>Message (up to {MAX} bytes, so it stays in one block)</label>
      <input id={`${uid}-m`} value={text} maxLength={140} autoComplete="off" spellCheck={false} aria-invalid={tooLong} aria-describedby={tooLong ? `${uid}-e` : undefined}
        onChange={(e) => { setText(e.target.value); if (byteLen(e.target.value) <= MAX) setRun(e.target.value) }} />
      {tooLong && <p id={`${uid}-e`} className="u-err" role="alert"><WarningCircle size={16} weight="fill" aria-hidden /> That is {byteLen(text)} bytes. This stepper shows one block, so keep it to {MAX} or fewer.</p>}
    </div>
  )
  return <StepPlayer label="Implement SHA3-256 step by step" checkedLabel="Run here: matches the NIST example for abc, the empty message and a 200-letter message" listings={listings} steps={steps} header={header} ticks={[{ at: 3, label: "1" }, { at: 9, label: "7" }, { at: 15, label: "13" }, { at: 21, label: "19" }, { at: 26, label: "24" }]} />
}
