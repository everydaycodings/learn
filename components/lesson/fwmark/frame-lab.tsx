"use client"
// Level 1: pick a session and see its 32 bits and the A/B choice of the first 32 segments.
import { useState } from "react"
import { ALICE, BOB, CAROL, FRAME_BITS, schedule } from "@/lib/fwmark"
import { Columns, FrameBits } from "./parts"
import "./fw.css"

const WHO: [string, number][] = [["alice", ALICE], ["bob", BOB], ["carol", CAROL]]

export function FrameLab() {
  const [who, setWho] = useState(0)
  const [name, id] = WHO[who]
  const s = schedule(id).slice(0, FRAME_BITS)
  return (
    <div className="u-panel">
      <div className="fw-ctl">
        <div className="fw-btns" role="group" aria-label="Choose a session">
          {WHO.map(([n, v], i) => (
            <button key={n} type="button" className="u-btn-quiet" aria-pressed={who === i} onClick={() => setWho(i)}>{n}, session {v}</button>
          ))}
        </div>
      </div>
      <FrameBits id={id} />
      <p className="fw-lab">What {name}&apos;s player is given, segment by segment</p>
      <Columns s={s} reveal={FRAME_BITS} label={`${name}'s first 32 segments: ${s}`} />
      <p className="fw-res" role="status">{name} gets {s.split("").filter((c) => c === "B").length} B segments and {s.split("").filter((c) => c === "A").length} A segments in the first {FRAME_BITS}. Someone else gets a different mix, so each copy is different.</p>
    </div>
  )
}
