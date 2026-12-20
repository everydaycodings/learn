"use client"
// Level 2 figure: text -> bytes -> bits -> 6-bit groups -> numbers -> characters, one stage at a time, with the padding cases.
import { useId, useState } from "react"
import { CaretLeft, CaretRight } from "@phosphor-icons/react"
import { ALPHABET, base64Encode, fromText, groupTrace, type Bytes } from "@/lib/basics"
import "./basics.css"

const STAGES = [
  ["Text to bytes", "Each character is stored as one byte, a number from 0 to 255."],
  ["Bytes to bits", "Each byte is eight bits. Three bytes make 24 bits."],
  ["Regroup the 24 bits, six at a time", "The same 24 bits, cut into four pieces of six instead of three pieces of eight."],
  ["Six bits are a number from 0 to 63", "Six bits can be set in 64 ways, so each piece is one number from 0 to 63."],
  ["Look each number up in the alphabet", "The alphabet has 64 characters, one for each number. A group with fewer than three bytes ends with = signs."],
] as const

const bits = (b: number) => b.toString(2).padStart(8, "0")

/** One group of up to three bytes, shown up to `stage` (0..4). */
export function GroupCard({ chunk, stage, label }: { chunk: Bytes; stage: number; label: string }) {
  const g = groupTrace(chunk)
  const filler = (k: number) => k >= chunk.length
  const all = [0, 1, 2].map((k) => (filler(k) ? "00000000" : bits(chunk[k]))).join("")
  const six = [0, 1, 2, 3].map((k) => all.slice(6 * k, 6 * k + 6))
  const word = chunk.map((b) => String.fromCharCode(b)).join("")
  return (
    <div className="bsc-group" role="group" aria-label={label}>
      <p>{label}{g.pad ? `: ${chunk.length} byte${chunk.length > 1 ? "s" : ""} only, so ${g.pad} = sign${g.pad > 1 ? "s" : ""}` : ""}</p>
      <div className="bsc-row" data-on="true">
        <span>Bytes (the characters {JSON.stringify(word)})</span>
        <ul className="bsc-cells">
          {[0, 1, 2].map((k) => <li key={k} className={`bsc-cell${filler(k) ? " is-filler" : ""}`}>{filler(k) ? <>none<small>filler 0</small></> : <>{chunk[k]}<small>{JSON.stringify(String.fromCharCode(chunk[k])).slice(1, -1)}</small></>}</li>)}
        </ul>
      </div>
      <div className="bsc-row" data-on={stage >= 1 ? "true" : "false"}>
        <span>Bits, eight per byte</span>
        <p className="bsc-bits">{[0, 1, 2].map((k) => <span key={k} className={filler(k) ? "is-filler" : ""}>{all.slice(8 * k, 8 * k + 8)}</span>)}</p>
      </div>
      <div className="bsc-row" data-on={stage >= 2 ? "true" : "false"}>
        <span>The same bits, six per piece</span>
        <p className="bsc-bits bsc-six">{six.map((s, k) => <span key={k}>{s}</span>)}</p>
      </div>
      <div className="bsc-row" data-on={stage >= 3 ? "true" : "false"}>
        <span>As numbers</span>
        <ul className="bsc-cells">{g.sextets.map((s, k) => <li key={k} className={`bsc-cell${k >= g.keep ? " is-filler" : ""}`}>{s}</li>)}</ul>
      </div>
      <div className="bsc-row" data-on={stage >= 4 ? "true" : "false"}>
        <span>Characters</span>
        <ul className="bsc-cells">{g.chars.map((c, k) => <li key={k} className={`bsc-cell${k >= g.keep ? " is-pad" : ""}`}>{k < g.keep ? c : "="}</li>)}</ul>
      </div>
    </div>
  )
}

export function AlphabetTable({ hits }: { hits: number[] }) {
  return (
    <ul className="bsc-alpha" aria-label="The Base64 alphabet, numbered 0 to 63">
      {Array.from(ALPHABET, (c, i) => <li key={i} className={hits.includes(i) ? "is-hit" : ""}>{c}<small>{i}</small></li>)}
    </ul>
  )
}

const PRESETS = [["Hi Bob", "6 bytes"], ["Hi B", "4 bytes"], ["Hi", "2 bytes"]] as const

export function Base64Steps() {
  const uid = useId()
  const [text, setText] = useState("Hi Bob")
  const [stage, setStage] = useState(0)
  const data = fromText(text)
  const groups = Array.from({ length: Math.ceil(data.length / 3) }, (_, i) => data.slice(3 * i, 3 * i + 3))
  const [title, expl] = STAGES[stage]
  return (
    <figure className="bsc-fig u-panel">
      <div className="bsc-ctl">
        <div className="u-field bsc-msg">
          <label htmlFor={`${uid}-t`}>Message (up to 12 characters)</label>
          <input id={`${uid}-t`} value={text} maxLength={12} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="bsc-presets" role="group" aria-label="Example messages">
          {PRESETS.map(([p, n]) => <button key={p} type="button" className="u-btn-quiet" aria-pressed={text === p} onClick={() => setText(p)}>{p} ({n})</button>)}
        </div>
      </div>
      <div className="bsc-nav">
        <button type="button" className="u-icon" onClick={() => setStage(stage - 1)} disabled={stage === 0} aria-label="Previous stage"><CaretLeft size={18} /></button>
        <button type="button" className="u-icon" onClick={() => setStage(stage + 1)} disabled={stage === 4} aria-label="Next stage"><CaretRight size={18} /></button>
        <input className="u-range" type="range" min={0} max={4} value={stage} onChange={(e) => setStage(+e.target.value)} aria-label="Stage" aria-valuetext={`Stage ${stage + 1} of 5, ${title}`} />
      </div>
      <p className="bsc-stage">{stage + 1}. {title}</p>
      <p className="u-why" role="status">{expl}</p>
      {data.length ? (
        <div className="bsc-groups">{groups.map((g, i) => <GroupCard key={i} chunk={g} stage={stage} label={`Group ${i + 1}`} />)}</div>
      ) : <p className="u-cap">Type a message to start.</p>}
      {stage === 4 && data.length > 0 && <p className="bsc-total">Base64 text: <b>{base64Encode(data)}</b> ({data.length} bytes became {base64Encode(data).length} characters)</p>}
    </figure>
  )
}
