"use client"
// The listing on the step player: type a message and a key, step through picture, bits, hide, reveal, spread.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { KEY, MESSAGE, W, H, capacity, compare, embed, fromBytes, extract, keyedOrder, makePicture, stream, toBytes } from "@/lib/stego"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Chips, PixelCanvas } from "./picture"
import "./st.css"

const cover = makePicture()
const group = (b: number[]) => b.join("").replace(/(.{4})/g, "$1 ").trim()

export function StegoStepper({ listings }: { listings: CodeListing[] }) {
  const [text, setText] = useState(MESSAGE)
  const [key, setKey] = useState(KEY)
  const room = capacity(cover.px.length)
  const data = useMemo(() => toBytes(text), [text])
  const ok = data.length <= room
  const bits = useMemo(() => stream(ok ? data : []), [ok, data])
  const plain = useMemo(() => embed(cover.px, ok ? data : []), [ok, data])
  const order = useMemo(() => keyedOrder(cover.px.length, key), [key])
  const spread = useMemo(() => embed(cover.px, ok ? data : [], order), [ok, data, order])
  const back = fromBytes(extract(plain) ?? [])
  const backKeyed = fromBytes(extract(spread, order) ?? [])
  const wrong = fromBytes(extract(spread, keyedOrder(cover.px.length, key + 1)) ?? [])
  const d = compare(cover.px, plain)
  const pix = (idx: number[]) => Array.from(new Set(idx.map((i) => Math.floor(i / 3))))
  const upto = Math.min(bits.length, 40)

  const steps: PlayerStep[] = useMemo(() => [
    { title: "Make the picture", region: "picture",
      figure: <PixelCanvas px={cover.px} w={W} h={H} label="The generated cover picture" />,
      text: <p>The generator makes {W} × {H} pixels, three numbers each, so {cover.px.length} values. The same few lines give the same picture in every language, so your results match the page.</p> },
    { title: "Turn the message into bits", region: "bits",
      figure: <div className="st-fig"><p className="st-read"><b>Length:</b> <span className="mono">{group(bits.slice(0, 16))}</span> is {data.length}</p><p className="st-read"><b>Message:</b> <span className="mono">{group(bits.slice(16, upto))}{bits.length > upto ? " …" : ""}</span></p></div>,
      text: <p>{ok ? `Two length bytes, then each letter as eight bits: ${bits.length} bits in all.` : `That is ${data.length} bytes, and ${room} fit. Shorten it.`}</p> },
    { title: "Hide: replace the last bits", region: "hide",
      figure: <div className="st-fig"><Chips values={cover.px} start={16} count={8} label="Values 16 to 23 before" /><Chips values={plain} start={16} count={8} hit={() => bits.length > 16} label="Values 16 to 23 after" /></div>,
      text: <p>Values 16 to 23 before (top row) and after. {d.changed} of {d.total} values changed, none by more than {d.biggest}.</p> },
    { title: "Reveal: read the last bits", region: "reveal",
      figure: <p className="st-read"><b>Read back:</b> {back || "(nothing)"}</p>,
      text: <p>Read the length, check it fits, then read that many bytes. Nothing but the stego picture is needed.</p> },
    { title: "Spread the bits with a key", region: "spread",
      figure: <div className="st-fig"><PixelCanvas px={spread} w={W} h={H} markTone="key" marks={pix(bits.map((_, i) => order[i]))} label="Pixels that carry the message when the key picks the places" /><p className="st-read"><b>Right key:</b> {backKeyed || "(nothing)"} <br /><b>Key plus one:</b> {wrong === text ? wrong : "not the message"}</p></div>,
      text: <p>The key shuffles the places 0 to {cover.px.length - 1}. Bit i goes to place order[i]. The first places this key picks: {order.slice(0, 5).join(", ")}.</p> },
  ], [bits, data.length, d.changed, d.total, d.biggest, ok, room, plain, back, spread, order, backKeyed, wrong, text, upto])

  const header = (
    <>
      <div className="u-field">
        <label htmlFor="st-step-msg">Message</label>
        <input id="st-step-msg" value={text} maxLength={80} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} aria-invalid={!ok} />
        {!ok && <p className="u-err">{data.length} bytes is more than the {room} that fit.</p>}
      </div>
      <div className="u-field">
        <label htmlFor="st-step-key">Key (a whole number)</label>
        <input id="st-step-key" type="number" min={0} max={4294967295} step={1} value={key} onChange={(e) => setKey(Math.max(0, Math.min(4294967295, Math.floor(+e.target.value || 0))))} />
      </div>
    </>
  )
  return <StepPlayer label="Hide a message step by step" listings={listings} steps={steps} header={header} checkedLabel="Run in five languages: same output" />
}
