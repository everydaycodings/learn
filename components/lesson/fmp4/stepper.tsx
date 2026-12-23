"use client"
// The from-scratch listing on the generic step player: header, walk, timescale, fragment, trun, locate, refuse, on the 257-byte toy file.
import { useMemo, useState } from "react"
import { TOY_DURATION, TOY_START, TOY_TIMESCALE, child, damaged, flat, readBoxes, readMdhd, readMfhd, readMovie, readTfdt, readTfhd, readTree, readTrun, ticksToMs, toyFile } from "@/lib/fmp4"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { HeaderBytes, TFHD_NAMES, TRUN_NAMES } from "./parts"
import "./fmp4.css"

const TOY = toyFile()
const TREE = readTree(TOY).nodes
const MOVIE = readMovie(TOY)
const SAMPLES = MOVIE.fragments[0].samples
const MOOF = TREE[3]
const TRAF = child(MOOF, "traf")!
const MDHD = child(child(child(TREE[1], "trak"), "mdia"), "mdhd")!
const on = (flags: number, list: [number, string][]) => list.filter(([m]) => flags & m).map(([, n]) => n)
const ms = (t: number) => (Math.round(ticksToMs(t, TOY_TIMESCALE) * 10) / 10).toFixed(1)

export function Fmp4Stepper({ listings }: { listings: CodeListing[] }) {
  const [follow, setFollow] = useState(1)

  const steps: PlayerStep[] = useMemo(() => {
    const tfhd = readTfhd(TOY, child(TRAF, "tfhd")!)
    const trun = readTrun(TOY, child(TRAF, "trun")!)
    const s = SAMPLES[follow]
    const first = readBoxes(TOY).boxes[0]
    return [
      {
        title: "Read one header",
        region: "header",
        figure: <HeaderBytes file={TOY} box={first} />,
        text: <p>The first 8 bytes are a size and four letters. The function returns the box, or the reason it cannot be right. Here: {first.type}, {first.size} bytes. A size of 1 (the real size follows, in 8 more bytes) and a size of 0 (to the end of the parent) are handled first. Then three checks keep a damaged size from doing harm: fewer than 8 bytes left, a size below the header, and a size past the end of the parent.</p>,
      },
      {
        title: "Walk the boxes",
        region: "walk",
        figure: <pre className="fm-tree mono" aria-label="The boxes of the toy file">{flat(TREE).map(({ node, depth }) => `${"  ".repeat(depth)}${node.type} ${node.size} at ${node.start}`).join("\n")}</pre>,
        text: <p>Boxes are read one after another, and a container is read from the inside before the walk moves on. {flat(TREE).length} boxes in all. The unknown box <span className="mono">free</span> is skipped by its size, like every box the walker does not need.</p>,
      },
      {
        title: "Find the timescale",
        region: "timescale",
        figure: (
          <table className="fm-tbl">
            <caption>Inside the mdhd box (starts at byte {MDHD.start})</caption>
            <thead><tr><th scope="col">Field</th><th scope="col">Bytes</th><th scope="col">Value</th></tr></thead>
            <tbody>
              <tr><td>version and flags</td><td className="num">4</td><td className="num">0</td></tr>
              <tr><td>created, modified</td><td className="num">4 + 4</td><td className="num">0, 0</td></tr>
              <tr className="is-on"><td>timescale</td><td className="num">4</td><td className="num">{readMdhd(TOY, MDHD).timescale}</td></tr>
            </tbody>
          </table>
        ),
        text: <p>The function finds the first mdhd box, looking inside containers, and reads the number 12 bytes after the box header: {readMdhd(TOY, MDHD).timescale} ticks per second.</p>,
      },
      {
        title: "Read the fragment header",
        region: "fragment",
        figure: (
          <table className="fm-tbl">
            <caption>From mfhd, tfhd and tfdt</caption>
            <tbody>
              <tr><th scope="row">sequence number (mfhd)</th><td className="num">{readMfhd(TOY, child(MOOF, "mfhd")!)}</td></tr>
              <tr><th scope="row">track (tfhd)</th><td className="num">{tfhd.trackId}</td></tr>
              <tr><th scope="row">tfhd flags</th><td>{on(tfhd.flags, TFHD_NAMES).join("; ")}</td></tr>
              <tr><th scope="row">default sample duration</th><td className="num">{tfhd.duration} ticks</td></tr>
              <tr><th scope="row">first sample time (tfdt)</th><td className="num">{readTfdt(TOY, child(TRAF, "tfdt")!)} ticks = {ms(TOY_START)} ms</td></tr>
            </tbody>
          </table>
        ),
        text: <p>The tfhd flags say which optional fields follow, so the function adds up only the bytes that are there. The tfdt gives the time of the first sample: {TOY_START} ticks, which is 6 seconds.</p>,
      },
      {
        title: "Read the sample list",
        region: "trun",
        figure: (
          <table className="fm-tbl">
            <caption>From the trun box</caption>
            <tbody>
              <tr><th scope="row">flags</th><td>{on(trun.flags, TRUN_NAMES).join("; ")}</td></tr>
              <tr><th scope="row">sample count</th><td className="num">{trun.samples.length}</td></tr>
              <tr><th scope="row">data offset</th><td className="num">{trun.dataOffset}, from the start of the moof</td></tr>
              <tr><th scope="row">sizes</th><td className="num">{trun.samples.map((x) => x.size).join(", ")}</td></tr>
            </tbody>
          </table>
        ),
        text: <p>Before looping over the samples, the function compares the count with the bytes that exist in the box: a count of 4 billion with 12 bytes behind it is refused, not looped on.</p>,
      },
      {
        title: `Locate sample ${follow}`,
        region: "locate",
        figure: (
          <div className="fm-fig">
            <ul className="fm-bar" aria-label="The mdat box: its header, then the three samples">
              <li className="is-hdr" aria-label="mdat header, 8 bytes">head<b className="num">8</b></li>
              {SAMPLES.map((x) => <li key={x.index} aria-label={`sample ${x.index}, ${x.size} bytes`} className={x.index === follow ? "is-on" : ""} style={{ flexGrow: x.size }}>#{x.index}<b className="num">{x.size}</b></li>)}
            </ul>
            <p className="u-cap">In the bar, # is the sample number and the bold number is its size in bytes.</p>
            <p className="fm-eq">{MOOF.start} + {trun.dataOffset} = {SAMPLES[0].offset}{follow > 0 ? `, then + ${SAMPLES.slice(0, follow).map((x) => x.size).join(" + ")} = ${s.offset}` : ""}. Sample {follow} lasts {TOY_DURATION} ticks and starts at {s.dts} ticks = {ms(s.dts)} ms.</p>
          </div>
        ),
        text: <p>The first sample starts data offset bytes after the start of the moof, and each next one follows the one before. Before reading, the function checks that the whole run lies inside the file.</p>,
      },
      {
        title: "Try damaged copies",
        region: "refuse",
        figure: (
          <div className="fm-scroll">
            <table className="fm-tbl">
              <thead><tr><th scope="col">Damaged copy</th><th scope="col">Result</th><th scope="col">Boxes seen</th></tr></thead>
              <tbody>{damaged().map((x) => <tr key={x.name}><td>{x.name}</td><td>{x.why}</td><td className="num">{x.seen}</td></tr>)}</tbody>
            </table>
          </div>
        ),
        text: <p>The same functions, on seven copies with one field changed. A size of 0 is not an error, and that is the trap: it makes the first box swallow the whole file, and the reader then finds no moof.</p>,
      },
    ]
  }, [follow])

  return (
    <StepPlayer
      label="Reading a fragmented MP4 from scratch"
      listings={listings}
      steps={steps}
      checkedLabel="Run in all five languages on a 257-byte toy file: the same output each time, and the same numbers as the TypeScript reader in this lesson, which is checked against ffprobe on a real fragmented MP4"
      header={
        <div className="fm-ctl">
          <div className="u-field">
            <label htmlFor="fm-follow">Which frame to follow in the last steps</label>
            <select id="fm-follow" value={follow} onChange={(e) => setFollow(Number(e.target.value))}>
              {SAMPLES.map((x) => <option key={x.index} value={x.index}>Sample {x.index} ({x.size} bytes)</option>)}
            </select>
          </div>
        </div>
      }
    />
  )
}
