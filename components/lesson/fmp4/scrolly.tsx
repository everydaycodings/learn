"use client"
// Level 2 sticky figure: one state per step, every number read from the test clip by lib/fmp4.ts.
import type { ReactNode } from "react"
import { child, fullHeader, readTfhd, readTrun, ticksToMs } from "@/lib/fmp4"
import { Scrolly } from "../scrolly"
import { FILE, MOVIE, PLAIN, PLAIN_TREE, TABLE, TIMESCALE, TREE, hex2 } from "./data"
import { HeaderBytes, Nest, Strip, TFHD_NAMES, TRUN_NAMES } from "./parts"
import "./fmp4.css"

const F1 = MOVIE.fragments[0]
const F2 = MOVIE.fragments[1]
const moov = TREE[1]
const trafOf = (f: typeof F1) => child(f.moof, "traf")!
const names = (flags: number, list: [number, string][]) => list.filter(([m]) => flags & m).map(([, n]) => n)

function Header() {
  return (
    <figure className="fm-fig" aria-label="A box header and where the next box starts">
      <p className="fm-h">The header of the first moof box</p>
      <HeaderBytes file={FILE} box={F1.moof} />
      <p className="fm-eq">It starts at byte {F1.moof.start} and is {F1.moof.size} bytes long, so the next box starts at {F1.moof.start} + {F1.moof.size} = {F1.moof.end}. That is where the mdat box begins (byte {F1.mdat!.start}).</p>
      <Strip nodes={[F1.moof, F1.mdat!]} label="The moof box, then the mdat box that follows it" />
    </figure>
  )
}

function Nesting() {
  const sum = moov.children.reduce((s, c) => s + c.size, 0)
  return (
    <figure className="fm-fig" aria-label="Boxes nested inside the moov box">
      <p className="fm-h">Inside moov</p>
      <p className="fm-eq">The size of moov counts everything inside it: {moov.children.map((c) => c.size).join(" + ")} + {moov.header} (its own header) = {sum + moov.header} = {moov.size}.</p>
      <Nest nodes={[moov]} skip={["stbl"]} />
      <p className="fm-note">The stbl box holds {child(child(child(child(moov, "trak"), "mdia"), "minf"), "stbl")!.children.length} more boxes, left out here. A box with a thick outline holds other boxes. A box with a thin outline holds data.</p>
    </figure>
  )
}

function FullBoxes() {
  const mdhd = child(child(child(moov, "trak"), "mdia"), "mdhd")!
  const tfhd = child(trafOf(F1), "tfhd")!
  const trun = child(trafOf(F1), "trun")!
  const rows: [string, number, number, string[]][] = [
    ["mdhd", fullHeader(FILE, mdhd).version, fullHeader(FILE, mdhd).flags, []],
    ["tfhd", fullHeader(FILE, tfhd).version, readTfhd(FILE, tfhd).flags, names(readTfhd(FILE, tfhd).flags, TFHD_NAMES)],
    ["trun", fullHeader(FILE, trun).version, readTrun(FILE, trun).flags, names(readTrun(FILE, trun).flags, TRUN_NAMES)],
  ]
  return (
    <figure className="fm-fig" aria-label="Version and flags of three full boxes">
      <p className="fm-h">Version and flags in three real boxes</p>
      <div className="fm-scroll">
        <table className="fm-tbl">
          <caption>The four bytes after the header, read as one byte of version and three bytes of flags</caption>
          <thead><tr><th scope="col">Box</th><th scope="col">Version</th><th scope="col">Flags (hex)</th><th scope="col">Switched on</th></tr></thead>
          <tbody>
            {rows.map(([t, v, f, on]) => (
              <tr key={t}><td className="mono">{t}</td><td className="num">{v}</td><td className="mono">{hex2((f >> 16) & 255)}{hex2((f >> 8) & 255)}{hex2(f & 255)}</td><td>{on.length ? on.join("; ") : "nothing: no optional fields"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fm-note">A switched-on flag means a field is present. The trun above lists a size for every sample, and the tfhd supplies a default duration, size and flags for the samples that do not state their own.</p>
    </figure>
  )
}

function Plain() {
  const moovP = PLAIN_TREE[3]
  return (
    <figure className="fm-fig" aria-label="A plain MP4 with its sample table at the end">
      <p className="fm-h">The same ten frames in a plain MP4</p>
      <Strip nodes={PLAIN_TREE} label="The boxes of the plain MP4, in file order" />
      <p className="fm-note">Here the pictures come first and the moov box, with the table of contents, comes last: it starts at byte {moovP.start} of {PLAIN.length}. A player cannot find a single frame until it has that table.</p>
      <div className="fm-scroll">
        <table className="fm-tbl">
          <caption>From the sample table (stsz sizes, stts durations, stco start of the chunk): the first five of {TABLE.sizes.length} samples</caption>
          <thead><tr><th scope="col">Sample</th><th scope="col">Size</th><th scope="col">Starts at byte</th><th scope="col">Lasts (ticks)</th></tr></thead>
          <tbody>{TABLE.sizes.slice(0, 5).map((s, i) => <tr key={i}><td className="num">{i}</td><td className="num">{s}</td><td className="num">{TABLE.offsets[i]}</td><td className="num">{TABLE.durations[i]}</td></tr>)}</tbody>
        </table>
      </div>
    </figure>
  )
}

function Fragmented() {
  const [ftyp, mv, m1, d1, m2, d2, mfra] = TREE
  return (
    <figure className="fm-fig" aria-label="A fragmented MP4 cut into an init segment and media segments">
      <p className="fm-h">The same clip, fragmented</p>
      <div className="fm-groups">
        <div className="fm-group"><span className="fm-glabel">Init segment: {ftyp.size + mv.size} bytes</span><Strip nodes={[ftyp, mv]} label="Init segment: ftyp and moov" /></div>
        <div className="fm-group"><span className="fm-glabel">Media segment 1: {m1.size + d1.size} bytes</span><Strip nodes={[m1, d1]} label="Media segment 1: moof and mdat" /></div>
        <div className="fm-group"><span className="fm-glabel">Media segment 2: {m2.size + d2.size} bytes</span><Strip nodes={[m2, d2]} label="Media segment 2: moof and mdat" /></div>
        <div className="fm-group"><span className="fm-glabel">Index at the end</span><Strip nodes={[mfra]} label="The mfra index box" /></div>
      </div>
      <p className="fm-note">The moov box is still there, but its sample table is empty (the mvex box inside it says fragments follow). Each moof lists the samples of the mdat right after it. {F1.samples.length} frames in the first segment, {F2.samples.length} in the second.</p>
    </figure>
  )
}

function Locate() {
  const trun = readTrun(FILE, child(trafOf(F1), "trun")!)
  const mdat = F1.mdat!
  return (
    <figure className="fm-fig" aria-label="How the trun box locates each sample in the mdat box">
      <p className="fm-h">Where the first fragment&apos;s samples are</p>
      <p className="fm-eq">The trun says data offset = {trun.dataOffset}. The moof starts at byte {F1.moof.start}, so the first sample starts at {F1.moof.start} + {trun.dataOffset} = {F1.moof.start + (trun.dataOffset ?? 0)}. That is the first byte after the mdat header: the mdat box starts at {mdat.start} and its header takes {mdat.header} bytes.</p>
      <ul className="fm-bar" aria-label="The mdat box: its header, then five samples end to end">
        <li className="is-hdr" aria-label="mdat header, 8 bytes">head<b className="num">8</b></li>
        {F1.samples.map((s) => <li key={s.index} aria-label={`sample ${s.index}, ${s.size} bytes`} style={{ flexGrow: Math.round(Math.sqrt(s.size)) }}>#{s.index}<b className="num">{s.size}</b></li>)}
      </ul>
      <div className="fm-scroll">
        <table className="fm-tbl">
          <caption>Each sample starts where the one before it ends. In the bar, # is the sample number and the bold number is its size in bytes (widths are not to scale).</caption>
          <thead><tr><th scope="col">Sample</th><th scope="col">Size</th><th scope="col">Starts at byte</th><th scope="col">Ends before byte</th></tr></thead>
          <tbody>{F1.samples.map((s) => <tr key={s.index}><td className="num">{s.index}</td><td className="num">{s.size}</td><td className="num">{s.offset}</td><td className="num">{s.offset + s.size}</td></tr>)}</tbody>
        </table>
      </div>
    </figure>
  )
}

function Time() {
  const dur = F1.samples[0].duration
  return (
    <figure className="fm-fig" aria-label="Ticks and the timescale">
      <p className="fm-h">Ticks, and what a tick is worth</p>
      <p className="fm-eq">The mdhd box says the timescale is {TIMESCALE}: {TIMESCALE} ticks make one second. Every frame lasts {dur} ticks, which is {dur} ÷ {TIMESCALE} = {dur / TIMESCALE} second, or {ticksToMs(dur, TIMESCALE)} milliseconds. The clip plays at {TIMESCALE / dur} frames per second.</p>
      <div className="fm-scroll">
        <table className="fm-tbl">
          <caption>The tfdt box gives the time of each fragment&apos;s first frame, in ticks</caption>
          <thead><tr><th scope="col">Fragment</th><th scope="col">tfdt (ticks)</th><th scope="col">Frames</th><th scope="col">Starts at (ms)</th><th scope="col">Lasts (ms)</th></tr></thead>
          <tbody>
            {[F1, F2].map((f) => (
              <tr key={f.sequence}><td className="num">{f.sequence}</td><td className="num">{f.samples[0].dts}</td><td className="num">{f.samples.length}</td><td className="num">{ticksToMs(f.samples[0].dts, TIMESCALE)}</td><td className="num">{ticksToMs(f.samples.reduce((s, x) => s + x.duration, 0), TIMESCALE)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fm-note">Fragment 2 starts at {F2.samples[0].dts} ticks because fragment 1 lasted {F1.samples.length} × {dur} = {F1.samples.length * dur} ticks. Add ticks up, and convert to time once, at the end.</p>
    </figure>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "header") return <Header />
  if (show === "nest") return <Nesting />
  if (show === "full") return <FullBoxes />
  if (show === "plain") return <Plain />
  if (show === "frag") return <Fragmented />
  if (show === "locate") return <Locate />
  return <Time />
}

export function Fmp4Scrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
