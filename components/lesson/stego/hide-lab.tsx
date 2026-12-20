"use client"
// Signature figure: type a message, see the picture unchanged, look at the numbers, and switch to the lowest bit plane.
import { useId, useMemo, useState } from "react"
import { H, MESSAGE, W, capacity, compare, embed, makePicture, readText, toBytes } from "@/lib/stego"
import { Chips, PixelCanvas, type View } from "./picture"
import "./st.css"

const cover = makePicture()
const ROOM = capacity(cover.px.length)

export function HideLab() {
  const uid = useId()
  const [text, setText] = useState(MESSAGE)
  const [plane, setPlane] = useState(false)
  const [pixel, setPixel] = useState(6)
  const bytes = useMemo(() => toBytes(text), [text])
  const fits = bytes.length <= ROOM
  const stego = useMemo(() => (fits ? embed(cover.px, bytes) : cover.px), [fits, bytes])
  const d = useMemo(() => compare(cover.px, stego), [stego])
  const view: View = plane ? "plane" : "colour"
  const bitsUsed = 16 + bytes.length * 8
  const lastPixel = Math.min(W * H - 1, Math.floor((bitsUsed - 1) / 3))
  const at = Math.min(pixel, W * H - 1) * 3
  const touched = (i: number) => fits && i < bitsUsed

  return (
    <section className="st-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Hide a message in a picture</p>
      <div className="st-ctl is-two">
        <div className="u-field">
          <label htmlFor={`${uid}-t`}>Message to hide</label>
          <input id={`${uid}-t`} value={text} maxLength={80} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-p`}>Pixel to look at: number {Math.min(pixel, W * H - 1)}, column {Math.min(pixel, W * H - 1) % W}, row {Math.floor(Math.min(pixel, W * H - 1) / W)}</label>
          <input id={`${uid}-p`} className="u-range" type="range" min={0} max={W * H - 1} value={pixel} onChange={(e) => setPixel(+e.target.value)} aria-valuetext={`Pixel ${pixel}`} />
        </div>
      </div>
      <label className="u-toggle"><input type="checkbox" checked={plane} onChange={(e) => setPlane(e.target.checked)} /> Show only the lowest bit of every value</label>

      <div className="st-two">
        <figure className="st-fig">
          <PixelCanvas px={cover.px} w={W} h={H} view={view} ring={pixel} onPick={setPixel} label={plane ? "Lowest bit of every value in the cover picture" : "The cover picture"} />
          <figcaption><b>Cover</b>{plane ? ": lowest bits only, white is 1" : ""}. Click or use the arrow keys to pick a pixel.</figcaption>
        </figure>
        <figure className="st-fig">
          <PixelCanvas px={stego} w={W} h={H} view={view} ring={pixel} onPick={setPixel} label={plane ? "Lowest bit of every value with the message inside" : "The picture with the message inside"} />
          <figcaption><b>With your message</b>{plane ? ": lowest bits only. The first " + (lastPixel + 1) + " pixels hold it, and it looks as noisy as the rest." : "."}</figcaption>
        </figure>
      </div>

      <table className="st-table">
        <caption className="sr-only">Three colour values of the chosen pixel, before and after</caption>
        <thead><tr><th scope="col">Value</th><th scope="col">Cover</th><th scope="col">With message</th></tr></thead>
        <tbody>
          {["red", "green", "blue"].map((name, c) => (
            <tr key={name} className={touched(at + c) ? "is-here" : undefined}>
              <th scope="row">{name}{touched(at + c) ? " (holds a message bit)" : ""}</th>
              <td><Chips values={cover.px} start={at + c} count={1} label={`${name} in the cover`} /></td>
              <td><Chips values={stego} start={at + c} count={1} hit={touched} label={`${name} with the message`} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="u-stats">
        <p><b>{d.changed}</b><span>of {d.total.toLocaleString("en")} values changed</span></p>
        <p><b>{d.biggest}</b><span>biggest change in any value</span></p>
        <p><b>{Math.round((bitsUsed / d.total) * 100)}%</b><span>of the lowest bits used ({bytes.length} of {ROOM} bytes)</span></p>
      </div>
      <p className="u-verdict" aria-live="polite">
        {fits
          ? `Reading the lowest bits back gives: “${readText(stego).text}”. ${d.changed} values changed, none by more than ${d.biggest}.`
          : `That is ${bytes.length} bytes and the picture has room for ${ROOM}. Shorten the message.`}
      </p>
    </section>
  )
}
