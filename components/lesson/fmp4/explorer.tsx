"use client"
// Level 1 hands-on figure: click a box of the real test clip to see its header bytes; open a container to see what it holds.
import { useState } from "react"
import type { Node } from "@/lib/fmp4"
import { FILE, TREE, info } from "./data"
import { HeaderBytes, isContainer } from "./parts"
import "./fmp4.css"

export function Explorer() {
  const [path, setPath] = useState<number[]>([])
  const [sel, setSel] = useState(0)
  const trail: Node[] = []
  let level: Node[] = TREE
  for (const i of path) { trail.push(level[i]); level = level[i].children }
  const box = level[Math.min(sel, level.length - 1)]
  const where = ["the file", ...trail.map((n) => n.type)]
  const open = (i: number) => { setPath([...path, i]); setSel(0) }
  const up = (depth: number) => { setPath(path.slice(0, depth)); setSel(0) }

  return (
    <figure className="fm-fig" aria-label="The boxes of a real video clip">
      <p className="fm-crumbs" aria-label="Where you are">
        {where.map((w, d) => (
          <span key={d}>
            {d > 0 && <span aria-hidden> / </span>}
            {d < where.length - 1 ? <button type="button" className="u-link" onClick={() => up(d)}>{w}</button> : <b>{w}</b>}
          </span>
        ))}
      </p>
      <ul className="fm-strip" aria-label={`Boxes inside ${where[where.length - 1]}. Pick one to see its header.`}>
        {level.map((n, i) => (
          <li key={i} style={{ flex: `${Math.round(Math.sqrt(n.size) * 10)} 1 auto` }}>
            <button type="button" aria-pressed={box === n} onClick={() => setSel(i)} className={`fm-box ${isContainer(n.type) ? "is-container" : n.type === "mdat" ? "is-data" : ""} ${box === n ? "is-on" : ""}`}>
              <b>{n.type}</b>
              <span className="num">{n.size} bytes</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="u-panel" aria-live="polite">
        <p className="fm-h" style={{ marginBottom: "0.6rem" }}><span className="mono">{box.type}</span>: {box.size} bytes, from byte {box.start} up to byte {box.end}</p>
        <HeaderBytes file={FILE} box={box} />
        <p className="u-why" style={{ marginTop: "0.75rem" }}>{info(box.type)}</p>
        {isContainer(box.type) && box.children.length > 0 && (
          <div className="fm-btns" style={{ marginTop: "0.5rem" }}>
            <button type="button" className="u-btn" onClick={() => open(level.indexOf(box))}>Open {box.type}</button>
            <span className="u-cap">It holds {box.children.length} boxes: {box.children.map((c) => c.type).join(", ")}.</span>
          </div>
        )}
      </div>
      <p className="fm-note">Widths are stretched so that small boxes stay readable: a box is not drawn in proportion to its size. The clip is a one-second test pattern of 64 by 64 pixels, made for this lesson.</p>
    </figure>
  )
}
