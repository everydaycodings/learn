"use client"
// Figure for the level 2 scrolly. `show` is one of pixel, tiny, bits, header, overwrite, read, capacity, spread.
import { Scrolly } from "../scrolly"
import { KEY, MESSAGE, W, H, capacity, embed, fromBits, keyedOrder, makePicture, stream, toBits, toBytes } from "@/lib/stego"
import { Chips, PixelCanvas } from "./picture"
import "./st.css"

const cover = makePicture()
const data = toBytes(MESSAGE)
const bits = stream(data)
const stego = embed(cover.px, data)
const P = 6 // the pixel the first steps look at: values 18, 19 and 20, which carry bits 18 to 20 of the stream
const rgb = (v: number[], p: number) => `rgb(${v[p * 3]}, ${v[p * 3 + 1]}, ${v[p * 3 + 2]})`
const flipped = cover.px.map((v) => v ^ 1)
const pixels = (idx: number[]) => Array.from(new Set(idx.map((i) => Math.floor(i / 3))))
const order = keyedOrder(cover.px.length, KEY)
const group = (b: number[]) => b.join("").replace(/(.{4})/g, "$1 ").trim()

function StegoFigure({ show }: { show: string; cycle: boolean }) {
  const body = (() => {
    switch (show) {
      case "pixel":
        return (
          <>
            <PixelCanvas px={cover.px} w={W} h={H} ring={P} label="The picture, with one pixel outlined" />
            <div className="st-swatches">
              <p className="st-swatch"><i style={{ background: rgb(cover.px, P) }} aria-hidden />Pixel {P}</p>
            </div>
            <Chips values={cover.px} start={P * 3} count={3} label="Red, green and blue of pixel 6" />
            <figcaption>One pixel is three numbers, in order: red {cover.px[P * 3]}, green {cover.px[P * 3 + 1]}, blue {cover.px[P * 3 + 2]}. Under each is the same number as eight bits.</figcaption>
          </>
        )
      case "tiny":
        return (
          <>
            <div className="st-swatches">
              <p className="st-swatch"><i style={{ background: rgb(cover.px, P) }} aria-hidden />As it is: {cover.px.slice(P * 3, P * 3 + 3).join(", ")}</p>
              <p className="st-swatch"><i style={{ background: rgb(flipped, P) }} aria-hidden />Last bits flipped: {flipped.slice(P * 3, P * 3 + 3).join(", ")}</p>
            </div>
            <figcaption>Flipping the last bit moves a value by exactly 1 out of 255 steps. In the picture each value changes by at most 1.</figcaption>
          </>
        )
      case "bits":
        return (
          <>
            <table className="st-table">
              <caption className="sr-only">Each letter of the message as a number and as eight bits</caption>
              <thead><tr><th scope="col">Letter</th><th scope="col">Number</th><th scope="col">Eight bits</th></tr></thead>
              <tbody>
                {data.map((b, i) => <tr key={i}><th scope="row">{MESSAGE[i] === " " ? "space" : MESSAGE[i]}</th><td>{b}</td><td className="mono">{toBits([b]).join("")}</td></tr>)}
              </tbody>
            </table>
            <figcaption>Nine letters, so 72 bits.</figcaption>
          </>
        )
      case "header":
        return (
          <>
            <p className="st-read"><b>Length, 16 bits:</b> <span className="mono">{group(bits.slice(0, 16))}</span> is {data.length}</p>
            <p className="st-read"><b>Then the message:</b> <span className="mono">{group(bits.slice(16, 40))} …</span></p>
            <figcaption>The first 16 bits say how many bytes follow. In total {bits.length} bits go into the picture: 16 + 72.</figcaption>
          </>
        )
      case "overwrite":
        return (
          <>
            <p className="st-fig"><b>Values 16 to 27 before</b></p>
            <Chips values={cover.px} start={16} count={12} label="Values 16 to 27 of the cover" />
            <p className="st-fig"><b>Message bits to put in</b> <span className="mono">{bits.slice(16, 28).join(" ")}</span> (the start of the letter M)</p>
            <p className="st-fig"><b>After</b></p>
            <Chips values={stego} start={16} count={12} hit={() => true} label="Values 16 to 27 of the stego picture" />
            <figcaption>Each last bit is replaced by one message bit. The top seven bits never change. When a bit already matches, nothing changes at all.</figcaption>
          </>
        )
      case "read":
        return (
          <>
            <Chips values={stego} start={16} count={8} hit={() => true} label="Values 16 to 23 of the stego picture" />
            <p className="st-read">Last bits: <span className="mono">{bits.slice(16, 24).join("")}</span> is {fromBits(bits.slice(16, 24))[0]}, the letter {String.fromCharCode(fromBits(bits.slice(16, 24))[0])}</p>
            <figcaption>The reader needs no original picture. Take the last bit of every value, read the length first, then that many bytes.</figcaption>
          </>
        )
      case "capacity":
        return (
          <table className="st-table">
            <caption className="sr-only">How much fits</caption>
            <tbody>
              <tr><th scope="row">Pixels</th><td>{W} × {H} = {W * H}</td></tr>
              <tr><th scope="row">Colour values</th><td>{W * H} × 3 = {cover.px.length}</td></tr>
              <tr><th scope="row">Bits for the message</th><td>{cover.px.length} − 16 = {cover.px.length - 16}</td></tr>
              <tr className="is-here"><th scope="row">Bytes that fit</th><td>{capacity(cover.px.length)}</td></tr>
              <tr><th scope="row">Our message</th><td>{data.length} bytes, using {bits.length} bits</td></tr>
            </tbody>
          </table>
        )
      default:
        return (
          <div className="st-two">
            <figure className="st-fig">
              <PixelCanvas px={cover.px} w={W} h={H} marks={pixels(bits.map((_, i) => i))} label="Pixels that hold the message when it is filled in from the top" />
              <figcaption><b>From the top:</b> the first {pixels(bits.map((_, i) => i)).length} pixels, a tidy run along the first rows.</figcaption>
            </figure>
            <figure className="st-fig">
              <PixelCanvas px={cover.px} w={W} h={H} markTone="key" marks={pixels(bits.map((_, i) => order[i]))} label="Pixels that hold the message when a key picks the places" />
              <figcaption><b>With a key:</b> {pixels(bits.map((_, i) => order[i])).length} pixels, scattered. Without the key, nobody knows which.</figcaption>
            </figure>
          </div>
        )
    }
  })()
  return <figure className="scr-f st-fig" role="group" aria-label="Hiding MEET AT 6, one step at a time">{body}</figure>
}

export const StegoScrolly = ({ children }: { children: React.ReactNode }) => <Scrolly Figure={StegoFigure}>{children}</Scrolly>
