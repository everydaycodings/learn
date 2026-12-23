"use client"
// Level 3: the listing on the step player, with the session and the number of cut segments as the reader's inputs.
import { useId, useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { ALICE, BOB, CAROL, EVENT_SEGMENTS, FRAME_BITS, crc8, damage, extract, idBytes, rank, schedule, sessions } from "@/lib/fwmark"
import { StepPlayer, type PlayerStep } from "../step-player"
import { FrameBits, Strip } from "./parts"
import "./fw.css"

const WHO: [string, number][] = [["alice", ALICE], ["bob", BOB], ["carol", CAROL]]
const IDS = sessions()

export function FwmarkStepper({ listings }: { listings: CodeListing[] }) {
  const uid = useId()
  const [who, setWho] = useState(0)
  const [cut, setCut] = useState(30)
  const [name, id] = WHO[who]
  const steps: PlayerStep[] = useMemo(() => {
    const copy = schedule(id)
    const leak = damage(copy, cut)
    const e = extract(leak)
    const top = rank(leak, IDS).slice(0, 3)
    return [
      {
        title: "Check number of the ID",
        region: "crc",
        figure: (
          <ul className="fw-rows">
            <li><span className="fw-l">session</span><span className="num">{id}</span></li>
            <li><span className="fw-l">its three bytes</span><span className="num">{idBytes(id).join(", ")}</span></li>
            <li><span className="fw-l">CRC-8</span><span className="num">{crc8(idBytes(id))}</span></li>
          </ul>
        ),
        text: <p>Each byte is mixed in and shifted through eight rounds. The check number is a function of the ID alone, so a reader can recompute it and compare. One flipped ID bit changes it, with a 1 in 256 chance that a wrong ID still passes.</p>,
      },
      {
        title: "Build the 32-bit frame",
        region: "frame",
        figure: <FrameBits id={id} />,
        text: <p>The 24 ID bits come first, then the 8 check bits, each group written most significant bit first. A 0 bit will be variant A and a 1 bit variant B.</p>,
      },
      {
        title: "Lay it along the segments",
        region: "schedule",
        figure: <Strip s={copy.slice(0, 64)} label={`The first 64 segments of ${name}'s copy: ${copy.slice(0, 64)}`} />,
        text: <p>Segment s gets frame bit s mod 32. The first 64 of the {EVENT_SEGMENTS} segments show the 32 letters twice.</p>,
      },
      {
        title: "A pirate damages the copy",
        region: "damage",
        figure: <Strip s={leak.slice(0, 64)} label={`The first 64 segments of the leak: ${leak.slice(0, 64)}`} />,
        text: <p>{cut} segments are cut off the start, every 11th later one is unreadable (?) and every 29th reads wrongly. {e.readable} of {EVENT_SEGMENTS} segments can still be read. Move the slider to cut more.</p>,
      },
      {
        title: "Read the ID back",
        region: "read",
        figure: (
          <ul className="fw-rows">
            <li><span className="fw-l">bits with no answer</span><span className="num">{e.unknown.length} of {FRAME_BITS}</span></li>
            <li><span className="fw-l">check</span><span>{e.unknown.length ? "not tried" : e.crcOk ? "matches" : "does not match"}</span></li>
            <li><span className="fw-l">result</span><span className="num">{e.id === null ? "no session named" : `session ${e.id}`}</span></li>
          </ul>
        ),
        text: <p>Each bit is the majority of its repeats. If any bit has no answer, or the check fails, the reader prints no ID. It never guesses.</p>,
      },
      {
        title: "Compare with every session",
        region: "compare",
        figure: (
          <ol className="fw-rank">
            {top.map((r, i) => <li key={r.id} className={r.id === id ? "is-us" : ""}><span className="num">{i + 1}</span><span>{r.id}</span><span className="num">{r.agree} of {e.readable}</span></li>)}
          </ol>
        ),
        text: <p>For each of the {IDS.length.toLocaleString("en")} made-up sessions, count the readable segments where the leak agrees with its schedule. When this much is cut, this search can still point at the right session even though the reader gave up.</p>,
      },
    ]
  }, [id, cut, name])
  const header = (
    <div className="fw-ctl">
      <div className="fw-btns" role="group" aria-label="Whose copy leaked">
        {WHO.map(([n], i) => <button key={n} type="button" className="u-btn-quiet" aria-pressed={who === i} onClick={() => setWho(i)}>{n}</button>)}
      </div>
      <div className="u-field">
        <label htmlFor={`${uid}-c`}>Segments cut off the start: {cut}</label>
        <input id={`${uid}-c`} className="u-range" type="range" min={0} max={EVENT_SEGMENTS} step={10} value={cut} onChange={(e) => setCut(Number(e.target.value))} />
      </div>
    </div>
  )
  return <StepPlayer label="Spell a session, damage the copy, read it back" listings={listings} steps={steps} checkedLabel="Run in all five languages: the output matches lib/fwmark.ts, and the CRC-8 matches the catalogue check value 0xf4." header={header} />
}
