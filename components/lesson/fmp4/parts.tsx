// Small pieces shared by the figures: the eight header bytes of a box, a row of boxes, and nested boxes.
import { TFHD, TRUN, type Box, type Node } from "@/lib/fmp4"
import { hex2 } from "./data"
import "./fmp4.css"

const WEIGHTS = [16777216, 65536, 256, 1]
const CONTAINER = new Set(["moov", "trak", "mdia", "minf", "stbl", "dinf", "edts", "mvex", "moof", "traf", "mfra"])
export const isContainer = (t: string) => CONTAINER.has(t)

const letter = (b: number) => (b >= 32 && b < 127 ? String.fromCharCode(b) : "?")

// The size bytes and the four letters of one box, with the sum that turns the bytes into the size.
export function HeaderBytes({ file, box }: { file: Uint8Array; box: Box }) {
  const at = (i: number) => file[box.start + i]
  const size = [0, 1, 2, 3].map(at)
  const terms = size.map((b, i) => (WEIGHTS[i] === 1 ? `${b}` : `${b} × ${WEIGHTS[i]}`))
  const field = size.reduce((s, b, i) => s + b * WEIGHTS[i], 0)
  const sum = `${terms.join(" + ")} = ${field}`
  const text = [4, 5, 6, 7].map(at)
  return (
    <div className="fm-hdr" role="group" aria-label={`Header of the ${box.type} box: size field ${field}, type ${box.type}`}>
      <div className="fm-hg is-size">
        <span className="fm-hname">size, 4 bytes</span>
        <div className="fm-cells">{size.map((b, i) => <span key={i} className="fm-cell mono">{hex2(b)}<i /></span>)}</div>
        <span className="fm-hval num">{sum}</span>
      </div>
      <div className="fm-hg is-type">
        <span className="fm-hname">type, 4 letters</span>
        <div className="fm-cells">{text.map((b, i) => <span key={i} className="fm-cell mono">{hex2(b)}<i>{letter(b)}</i></span>)}</div>
        <span className="fm-hval mono">{box.type}</span>
      </div>
      {box.big && (
        <div className="fm-hg is-size">
          <span className="fm-hname">real size, 8 bytes</span>
          <div className="fm-cells">{[8, 9, 10, 11, 12, 13, 14, 15].map((i) => <span key={i} className="fm-cell mono">{hex2(at(i))}<i /></span>)}</div>
          <span className="fm-hval num">{box.size} bytes</span>
        </div>
      )}
    </div>
  )
}

// A row of boxes. Width grows with the square root of the size, so a 16-byte box stays readable next to a 1,000-byte one.
export function Strip({ nodes, on, dim, label }: { nodes: Box[]; on?: number | null; dim?: boolean; label: string }) {
  return (
    <ul className="fm-strip" aria-label={label}>
      {nodes.map((n, i) => (
        <li key={i} style={{ flex: `${Math.round(Math.sqrt(n.size) * 10)} 1 auto` }}>
          <span className={`fm-box ${isContainer(n.type) ? "is-container" : n.type === "mdat" ? "is-data" : ""} ${on === i ? "is-on" : ""} ${dim && on !== i ? "is-dim" : ""}`}>
            <b>{n.type}</b>
            <span className="num">{n.size} bytes</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

// Boxes drawn inside the boxes that hold them, as in the file.
export function Nest({ nodes, on, skip = [] }: { nodes: Node[]; on?: string; skip?: string[] }) {
  return (
    <div className="fm-kids">
      {nodes.map((n, i) => {
        const open = n.children.length > 0 && !skip.includes(n.type)
        return (
          <div key={i} className={`fm-nest ${open ? "" : "is-leaf"} ${on === n.type ? "is-on" : ""}`}>
            <p className="fm-nl" style={{ margin: 0 }}><b>{n.type}</b><span className="num">{n.size} bytes{open ? ", holds boxes" : n.children.length ? ", holds boxes (not shown)" : ""}</span></p>
            {open && <Nest nodes={n.children} on={on} skip={skip} />}
          </div>
        )
      })}
    </div>
  )
}

export const TFHD_NAMES: [number, string][] = [[TFHD.BASE_OFFSET, "base data offset"], [TFHD.DESC_INDEX, "sample description index"], [TFHD.DURATION, "default sample duration"], [TFHD.SIZE, "default sample size"], [TFHD.FLAGS, "default sample flags"], [TFHD.MOOF_BASE, "offsets count from the start of the moof"]]
export const TRUN_NAMES: [number, string][] = [[TRUN.DATA_OFFSET, "data offset"], [TRUN.FIRST_FLAGS, "first sample flags"], [TRUN.DURATION, "duration per sample"], [TRUN.SIZE, "size per sample"], [TRUN.FLAGS, "flags per sample"], [TRUN.CTO, "composition time offset per sample"]]
