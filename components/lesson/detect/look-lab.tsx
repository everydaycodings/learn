"use client"
// Level 1 lab: pick how much is hidden and how to look at the picture. The detector's view is the red-green picture.
import { useId, useMemo, useState } from "react"
import { embed, fromBits, capacity, MESSAGE, toBytes } from "@/lib/stego"
import { isolated, randomBits, relation } from "@/lib/detect"
import { Canvas, lowBits } from "./picture"
import { H, W, cover, newMarks } from "./data"
import "./dt.css"

type View = "colour" | "red" | "relation"
const VIEWS: { id: View; name: string }[] = [
  { id: "colour", name: "Colours" },
  { id: "red", name: "Lowest bit of red" },
  { id: "relation", name: "Red against green" },
]
const ROOM = capacity(cover.length)
// The payloads: the lesson's message, then random-looking bytes (what a locked message looks like).
const PAYLOADS = [
  { id: "none", name: "Nothing", bytes: null as number[] | null },
  { id: "meet", name: `“${MESSAGE}”, 9 bytes`, bytes: toBytes(MESSAGE) },
  { id: "b50", name: "50 random bytes", bytes: fromBits(randomBits(8 * 50, 11)) },
  { id: "b150", name: "150 random bytes", bytes: fromBits(randomBits(8 * 150, 11)) },
  { id: "full", name: `${ROOM} random bytes (full)`, bytes: fromBits(randomBits(8 * ROOM, 11)) },
]
const cleanIso = isolated(relation(cover, 0, 1), W).length

export function LookLab() {
  const uid = useId()
  const [payload, setPayload] = useState("meet")
  const [view, setView] = useState<View>("colour")
  const p = PAYLOADS.find((x) => x.id === payload)!
  const stego = useMemo(() => (p.bytes ? embed(cover, p.bytes) : cover), [p])
  const marks = useMemo(() => newMarks(stego), [stego])
  const draw = (px: number[], withMarks: boolean) => {
    const common = { w: W, h: H }
    if (view === "colour") return <Canvas {...common} px={px} label="The picture in colour" />
    if (view === "red") return <Canvas {...common} bits={lowBits(px, 0)} label="The lowest bit of the red value of every pixel, white for 1" />
    return <Canvas {...common} bits={relation(px, 0, 1)} marks={withMarks ? marks : []} label="Where the lowest bits of red and green differ, white for different. Ringed pixels are isolated bits a clean picture does not have." />
  }
  const said = !p.bytes
    ? "Nothing is hidden, so both pictures are the same."
    : view === "relation"
      ? marks.length > 0
        ? `The clean picture has ${cleanIso} isolated bits in this view. This one has ${cleanIso + marks.length}, ${marks.length} of them new and ringed. Something is hidden.`
        : `No new isolated bits: this payload is too small to leave one in this view.`
      : view === "colour"
        ? "In colour the two pictures look the same. Try the other views."
        : "The lowest bit of red looks like noise in both pictures, so this view gives nothing away. Try red against green."
  return (
    <section className="dt-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Look at a picture with and without a hidden message</p>
      <div className="dt-ctl is-two">
        <fieldset className="dt-ctl">
          <legend>What is hidden</legend>
          <div className="dt-btns">
            {PAYLOADS.map((x) => <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={payload === x.id} onClick={() => setPayload(x.id)}>{x.name}</button>)}
          </div>
        </fieldset>
        <fieldset className="dt-ctl">
          <legend>How to look</legend>
          <div className="dt-btns">
            {VIEWS.map((x) => <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={view === x.id} onClick={() => setView(x.id)}>{x.name}</button>)}
          </div>
        </fieldset>
      </div>
      <div className="dt-two">
        <figure className="dt-fig">
          {draw(cover, false)}
          <figcaption><b>Cover</b>, nothing hidden</figcaption>
        </figure>
        <figure className="dt-fig">
          {draw(stego, true)}
          <figcaption><b>Picture to inspect</b>{p.bytes ? `, with ${p.bytes.length} bytes hidden from the top` : ""}</figcaption>
        </figure>
      </div>
      <div className="u-stats">
        <p><b>{cleanIso}</b><span>isolated bits in the cover, red against green</span></p>
        <p><b>{cleanIso + marks.length}</b><span>isolated bits in the picture to inspect</span></p>
        <p><b>{marks.length}</b><span>new ones, ringed in the picture</span></p>
      </div>
      <p className="u-verdict" aria-live="polite">{said}</p>
    </section>
  )
}
