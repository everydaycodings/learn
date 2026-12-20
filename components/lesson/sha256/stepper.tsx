"use client"
// SHA-256 on the generic step player: type a short message, then walk through padding, the schedule and all 64 rounds.
import { useId, useMemo, useState } from "react"
import { WarningCircle } from "@phosphor-icons/react"
import { H0, K, fromText, toHex, trace, word } from "@/lib/sha256"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Bytes, Words } from "./shared"
import { RoundFigure, padKinds } from "./walk"
import "./sha256.css"

const MAX = 55 // the longest message that still fits in one block
const byteLen = (s: string) => fromText(s).length

export function ShaStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [text, setText] = useState("abc")
  const [run, setRun] = useState("abc")
  const tooLong = byteLen(text) > MAX
  const tr = useMemo(() => trace(fromText(run)), [run])
  const blk = tr.blocks[0]
  const n = byteLen(run)

  const steps: PlayerStep[] = useMemo(() => {
    const out: PlayerStep[] = []
    const add = (title: string, region: string, figure: React.ReactNode, text: string) => out.push({ title, region, figure, text: <p>{text}</p> })
    add("The message", "pad", <Bytes bytes={fromText(run)} kinds={fromText(run).map(() => "msg" as const)} label="Bytes of the typed text" />, `"${run}" is ${n} byte${n === 1 ? "" : "s"}: ${toHex(fromText(run)).match(/../g)?.join(" ") || "none"}.`)
    add("Padding", "pad", <Bytes bytes={tr.padded} kinds={padKinds(n, 64)} label="Padded block" />, `Add 80, then zeros, then the length in bits (${n * 8}, which is ${(n * 8).toString(16)} in hex) in the last 8 bytes. Now it is exactly 64 bytes.`)
    add("Sixteen words", "schedule", <Words label="Block words" items={blk.W.slice(0, 16).map((v, i) => ({ label: `W${i}`, value: v }))} />, "Every 4 bytes become one 32-bit word, biggest byte first. These are W0 to W15.")
    add("Grow to 64 words", "schedule", <Words label="Schedule words 16 to 27" items={blk.W.slice(16, 28).map((v, i) => ({ label: `W${i + 16}`, value: v }))} />, `Each new word mixes four earlier ones with the small sigmas. W16 is ${word(blk.W[16])}, and the schedule runs on to W63 (${word(blk.W[63])}). Words 16 to 27 are shown.`)
    add("Start values", "constants", <Words label="Start values" items={H0.map((v, i) => ({ label: "abcdefgh"[i], value: v }))} />, "The eight working variables a to h start at fixed numbers, the square roots of the first eight primes.")
    for (let t = 0; t < 64; t++) {
      const r = blk.rounds[t]
      out.push({
        title: `Round ${t}`, region: "rounds",
        figure: <RoundFigure t={t} trace={blk} />,
        text: <p>{`T1 is ${word(r.t1)} and T2 is ${word(r.t2)}. New a = T1 + T2 = ${word(r.after[0])}, new e = d + T1 = ${word(r.after[4])}. The round constant is ${word(K[t])}.`}</p>,
      })
    }
    add("Add back", "rounds", <Words label="Digest words" items={blk.out.map((v, i) => ({ label: `H${i}`, value: v, hot: true }))} />, "Each start value is added to the variable it became. That sum is the new running value.")
    add("The digest", "digest", <Words cols={2} label="Digest words" items={tr.digest.map((v, i) => ({ label: `H${i}`, value: v }))} />, `Written out as 32 bytes: ${toHex(tr.digest.flatMap((x) => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]))}.`)
    return out
  }, [run, tr, blk, n])

  const header = (
    <div className="u-field sp-wide">
      <label htmlFor={`${uid}-m`}>Message (up to {MAX} bytes, so it stays in one block)</label>
      <input id={`${uid}-m`} value={text} maxLength={120} autoComplete="off" spellCheck={false} aria-invalid={tooLong} aria-describedby={tooLong ? `${uid}-e` : undefined}
        onChange={(e) => { setText(e.target.value); if (byteLen(e.target.value) <= MAX) setRun(e.target.value) }} />
      {tooLong && <p id={`${uid}-e`} className="u-err" role="alert"><WarningCircle size={16} weight="fill" aria-hidden /> That is {byteLen(text)} bytes. This stepper shows one block, so keep it to {MAX} or fewer.</p>}
    </div>
  )
  return <StepPlayer label="Implement SHA-256 step by step" checkedLabel="Run here: matches the NIST examples for abc and 56 letters" listings={listings} steps={steps} header={header} ticks={[{ at: 5, label: "0" }, { at: 21, label: "16" }, { at: 37, label: "32" }, { at: 53, label: "48" }, { at: 68, label: "63" }]} />
}
