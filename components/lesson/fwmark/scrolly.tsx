"use client"
// Level 2: the parts of the scheme, each with a control that runs the real toy from lib/fwmark.ts.
import { useId, useState, type ReactNode } from "react"
import { ALICE, BOB, EVENT_SEGMENTS, FRAME_BITS, SEG_SECONDS, damage, extract, schedule, segmentsNeeded } from "@/lib/fwmark"
import { Scrolly } from "../scrolly"
import { FrameBits, Strip } from "./parts"
import "./fw.css"

const COPY = schedule(ALICE)

function FrameFig() {
  return (
    <div className="u-panel">
      <FrameBits id={ALICE} />
      <p className="fw-res">Alice is session {ALICE}. In 24 binary digits that is the first three groups. The last group is a small number worked out from the first three, so a reader can tell whether it read them right.</p>
    </div>
  )
}

function RepeatFig() {
  const rows = Array.from({ length: EVENT_SEGMENTS / FRAME_BITS }, (_, r) => COPY.slice(r * FRAME_BITS, (r + 1) * FRAME_BITS))
  return (
    <div className="u-panel">
      {rows.map((r, i) => (
        <div key={i}>
          <p className="fw-lab">Segments {i * FRAME_BITS} to {i * FRAME_BITS + FRAME_BITS - 1}</p>
          <Strip s={r} label={`Segments ${i * FRAME_BITS} to ${i * FRAME_BITS + FRAME_BITS - 1} of Alice's copy: ${r}`} />
        </div>
      ))}
      <p className="fw-res">The same 32 choices come round {rows.length} times in the {EVENT_SEGMENTS} segments of this {EVENT_SEGMENTS * SEG_SECONDS / 60}-minute event. Look down one column: the letter is the same in every row.</p>
    </div>
  )
}

function VoteFig() {
  const uid = useId()
  const [p, setP] = useState(7)
  const leak = damage(COPY, 30)
  const idx = Array.from({ length: EVENT_SEGMENTS / FRAME_BITS }, (_, r) => p + r * FRAME_BITS)
  const rd = idx.map((s) => leak[s])
  const a = rd.filter((c) => c === "A").length, b = rd.filter((c) => c === "B").length
  const bit = a === b ? "unknown" : b > a ? "1 (B)" : "0 (A)"
  return (
    <div className="u-panel">
      <div className="fw-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-p`}>Which of the 32 bits: bit {p}</label>
          <input id={`${uid}-p`} className="u-range" type="range" min={0} max={FRAME_BITS - 1} value={p} onChange={(e) => setP(Number(e.target.value))} />
        </div>
      </div>
      <Strip s={rd.join("")} label={`The ${rd.length} readings of bit ${p}: ${rd.join(" ")}`} />
      <ul className="fw-rows">
        <li><span className="fw-l">Segments read</span><span className="mono">{idx.join(", ")}</span></li>
        <li><span className="fw-l">Count</span><span>{a} say A, {b} say B, {rd.length - a - b} unreadable</span></li>
      </ul>
      <p className="fw-res u-verdict" role="status">Bit {p} is {bit}. Alice&apos;s real bit {p} is {schedule(ALICE)[p] === "B" ? "1 (B)" : "0 (A)"}.</p>
      <p className="u-cap">This is Alice&apos;s copy with its first 30 segments cut off, every 11th segment unreadable and every 29th read the wrong way round.</p>
    </div>
  )
}

function LeakFig() {
  const uid = useId()
  const [cut, setCut] = useState(30)
  const [noisy, setNoisy] = useState(true)
  const leak = noisy ? damage(COPY, cut) : [...COPY].map((c, s) => (s < cut ? "?" : c)).join("")
  const e = extract(leak)
  return (
    <div className="u-panel">
      <div className="fw-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-c`}>Segments cut off the start: {cut} ({cut * SEG_SECONDS} seconds)</label>
          <input id={`${uid}-c`} className="u-range" type="range" min={0} max={EVENT_SEGMENTS} step={10} value={cut} onChange={(e2) => setCut(Number(e2.target.value))} />
        </div>
        <label className="u-toggle" htmlFor={`${uid}-n`}>
          <input id={`${uid}-n`} type="checkbox" checked={noisy} onChange={(e2) => setNoisy(e2.target.checked)} /> Also: every 11th segment unreadable, every 29th read wrongly
        </label>
      </div>
      <Strip s={leak} label={`The leaked copy: ${e.readable} of ${leak.length} segments readable`} />
      <ul className="fw-rows">
        <li><span className="fw-l">Readable</span><span className="num">{e.readable} of {leak.length}</span></li>
        <li><span className="fw-l">Bits with no answer</span><span className="num">{e.unknown.length} of {FRAME_BITS}</span></li>
        <li><span className="fw-l">Check</span><span>{e.unknown.length ? "not tried" : e.crcOk ? "matches" : "does not match"}</span></li>
      </ul>
      <p className="fw-res u-verdict" role="status">
        {e.id !== null ? `The reader recovers session ${e.id}.` : e.unknown.length ? `${e.unknown.length} bit${e.unknown.length > 1 ? "s have" : " has"} no readable segment, so no session is named.` : "All bits have an answer, but the check does not match, so the reader names nobody."}
      </p>
    </div>
  )
}

const WAYS = [["Lighthouse", 8], ["Made-up live event", EVENT_SEGMENTS], ["Made-up two-hour film", 1200]] as const
function ArithFig() {
  const uid = useId()
  const [w, setW] = useState(0)
  const [v, setV] = useState(2)
  const [name, n] = WAYS[w]
  const per = Math.log2(v)
  const bits = n * per
  const need = segmentsNeeded(FRAME_BITS, v)
  return (
    <div className="u-panel">
      <div className="fw-ctl">
        <div className="fw-btns" role="group" aria-label="Choose a video">
          {WAYS.map(([nm, c], i) => <button key={nm} type="button" className="u-btn-quiet" aria-pressed={w === i} onClick={() => setW(i)}>{nm}, {c} segments</button>)}
        </div>
        <div className="fw-btns" role="group" aria-label="Variants per segment">
          {[2, 4, 8].map((x) => <button key={x} type="button" className="u-btn-quiet" aria-pressed={v === x} onClick={() => setV(x)}>{x} variants</button>)}
        </div>
      </div>
      <ul className="fw-rows" id={uid}>
        <li><span className="fw-l">Bits per segment</span><span className="num">{per}</span></li>
        <li><span className="fw-l">Bits the video can spell</span><span className="num">{bits}</span></li>
        <li><span className="fw-l">Needed for one frame</span><span className="num">{FRAME_BITS} bits, {need} segments, {need * SEG_SECONDS} seconds</span></li>
        <li><span className="fw-l">Full copies of the frame</span><span className="num">{Math.floor(bits / FRAME_BITS)}</span></li>
        <li><span className="fw-l">Storage of marked segments</span><span className="num">{v} times</span></li>
      </ul>
      <p className="fw-res u-verdict" role="status">
        {bits < FRAME_BITS ? `${name} has room for ${bits} bits. A 32-bit frame does not fit, not even once. With ${bits} bits and no check, at most ${2 ** bits} different sessions could be told apart.` : `${name} holds the 32-bit frame ${Math.floor(bits / FRAME_BITS)} time${Math.floor(bits / FRAME_BITS) > 1 ? "s" : ""}, at ${v} times the storage for every marked segment.`}
      </p>
    </div>
  )
}

function DeliveryFig() {
  const a = schedule(ALICE), b = schedule(BOB)
  const row = (s: string, i: number) => `seg-${String(i).padStart(4, "0")}-${s[i].toLowerCase()}.m4s`
  return (
    <div className="u-panel fw-scroll">
      <table className="fw-table">
        <thead><tr><th scope="col">Segment</th><th scope="col">Alice&apos;s manifest names</th><th scope="col">Bob&apos;s manifest names</th></tr></thead>
        <tbody>
          {[0, 1, 2, 3, 4, 5].map((i) => <tr key={i}><td className="num">{i}</td><td className="mono">{row(a, i)}</td><td className="mono">{row(b, i)}</td></tr>)}
        </tbody>
      </table>
      <p className="u-cap">Made-up names on cdn.example.com. Either the manifest is written per session, as here, or one manifest is shared and the CDN picks the variant by the session&apos;s token.</p>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }): ReactNode {
  if (show === "frame") return <FrameFig />
  if (show === "repeat") return <RepeatFig />
  if (show === "vote") return <VoteFig />
  if (show === "leak") return <LeakFig />
  if (show === "delivery") return <DeliveryFig />
  return <ArithFig />
}

export function FwmarkScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }

