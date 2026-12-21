"use client"
// Figure for the level 2 scrolly. `show` is one of picture, pattern, add, grain, score, limit, attacks.
import { useMemo, type ReactNode } from "react"
import { ALPHA, KEY, STRENGTH, W, H, detect, highPass, normalTail, pattern } from "@/lib/watermark"
import { Scrolly } from "../scrolly"
import { LIMIT, f2, gray, marked, runAttacks, zOf } from "./data"
import { GrayCanvas, ScoreBar } from "./picture"
import "./wm.css"

const m = marked(STRENGTH)
const pat = pattern(KEY, W * H)
const at = (x: number, y: number) => y * W + x
const P = at(10, 10) // the pixel the numbers look at

const Chips = ({ items, label, key_ }: { items: [string, string][]; label: string; key_?: boolean }) => (
  <ul className="wm-chips" aria-label={label}>
    {items.map(([big, small], i) => <li key={i} className={`wm-chip${key_ ? " is-key" : ""}`}><span>{big}</span><small>{small}</small></li>)}
  </ul>
)

function Histogram() {
  const zs = useMemo(() => Array.from({ length: 1000 }, (_, k) => zOf(m, 1000 + k * 7919)), [])
  const lo = -4, hi = 6, bw = 0.5, bins = Math.round((hi - lo) / bw)
  const count = Array.from({ length: bins }, (_, b) => zs.filter((z) => z >= lo + b * bw && z < lo + (b + 1) * bw).length)
  const top = Math.max(...count, 1)
  const X = (z: number) => Math.round(((z - lo) / (hi - lo)) * 300 * 10) / 10 + 10
  const Y = (c: number) => Math.round((100 - (c / top) * 90) * 10) / 10 + 5
  const curve = Array.from({ length: 101 }, (_, i) => { const z = lo + (i / 100) * (hi - lo); const c = (1000 * bw * Math.exp(-0.5 * z * z)) / Math.sqrt(2 * Math.PI); return `${i ? "L" : "M"}${X(z)} ${Y(c)}` }).join(" ")
  return (
    <svg className="wm-hist" viewBox="0 0 320 125" role="img" aria-label={`Scores of 1000 wrong keys on the marked picture, as a bell curve around 0. The highest is ${f2(Math.max(...zs))}. The limit ${f2(LIMIT)} is far to the right of all of them.`}>
      {count.map((c, b) => <rect key={b} className="bar" x={X(lo + b * bw) + 0.5} y={Y(c)} width={Math.round((300 / bins) * 10) / 10 - 1} height={Math.round((105 - Y(c)) * 10) / 10} />)}
      <path className="curve" d={curve} />
      <line className="axis" x1="10" x2="310" y1="105" y2="105" />
      {[-4, -2, 0, 2, 4, 6].map((t) => <text key={t} x={X(t)} y="118" textAnchor="middle">{t}</text>)}
      <line className="limit" x1={X(LIMIT)} x2={X(LIMIT)} y1="5" y2="105" />
      <text x={X(LIMIT) - 3} y="14" textAnchor="end">limit {f2(LIMIT)}</text>
    </svg>
  )
}

function WmFigure({ show }: { show: string; cycle: boolean }) {
  const gr = highPass(gray.px, W, H), gm = highPass(m, W, H)
  const dR = detect(m, W, H, KEY), dW = detect(m, W, H, KEY + 1)
  const near = (px: number[]) => [px[at(9, 10)], px[at(11, 10)], px[at(10, 9)], px[at(10, 11)]]
  let body: ReactNode
  switch (show) {
    case "picture":
      body = (
        <>
          <GrayCanvas px={gray.px} w={W} h={H} label="The grey picture, 48 by 32 pixels" />
          <p className="wm-rowlabel">The first six grey values, left to right</p>
          <Chips label="Grey values of the first six pixels" items={gray.px.slice(0, 6).map((v, i) => [String(v), `place ${i}`])} />
          <p className="u-cap">48 × 32 = {W * H} grey values, each from 0 (black) to 255 (white).</p>
        </>
      )
      break
    case "pattern":
      body = (
        <>
          <GrayCanvas px={pat} signs w={W} h={H} label="The pattern for this key: white dots are +1, black dots are -1, in no order" />
          <p className="wm-rowlabel">The pattern for the lesson key {KEY}, places 0 to 7</p>
          <Chips key_ label="First eight entries of the pattern" items={pat.slice(0, 8).map((v, i) => [v > 0 ? "+1" : "−1", `place ${i}`])} />
          <p className="u-cap">White is +1, black is −1. The same key always gives the same pattern. Key {KEY + 1} gives another one.</p>
        </>
      )
      break
    case "add":
      body = (
        <>
          <GrayCanvas px={m} w={W} h={H} label={`The marked picture, strength ${STRENGTH}`} />
          <p className="wm-rowlabel">Places 0 to 5: picture + {STRENGTH} × pattern</p>
          <Chips label="First six values: before, pattern, after" items={gray.px.slice(0, 6).map((v, i) => [`${v} ${pat[i] > 0 ? "+" : "−"} ${STRENGTH} = ${m[i]}`, `place ${i}`])} />
          <p className="u-cap">Every value moves by exactly {STRENGTH}. The picture looks the same.</p>
        </>
      )
      break
    case "grain": {
      const p = near(gray.px), c = gray.px[P], pm = near(m), cm = m[P]
      body = (
        <>
          <div className="wm-two">
            <figure className="wm-fig"><GrayCanvas px={gr} w={W - 2} h={H - 2} base={gr.map(() => 0)} gain={6} label="What is left of the original after the high-pass step, made 6 times stronger" /><figcaption><b>Original</b>, grain only</figcaption></figure>
            <figure className="wm-fig"><GrayCanvas px={gm} w={W - 2} h={H - 2} base={gm.map(() => 0)} gain={6} label="What is left of the marked picture after the high-pass step, made 6 times stronger: the mark now shows as dots" /><figcaption><b>Marked</b>, grain only</figcaption></figure>
          </div>
          <p className="wm-calc">original: 4 × {c} − {p.join(" − ")} = {4 * c - p.reduce((a, b) => a + b, 0)}<br />marked: 4 × {cm} − {pm.join(" − ")} = {4 * cm - pm.reduce((a, b) => a + b, 0)}</p>
          <p className="u-cap">Pixel (10, 10) and its four neighbours. Smooth sky cancels to about 0. The mark does not, because its signs jump from pixel to pixel.</p>
        </>
      )
      break
    }
    case "score":
      body = (
        <>
          <div className="wm-stats">
            <p><b>{dR.S}</b><span>S: grain × pattern, added up</span></p>
            <p><b>{dR.Q}</b><span>Q: grain squared, added up</span></p>
            <p><b>{f2(dR.z)}</b><span>z = S ÷ √Q</span></p>
          </div>
          <div className="wm-scores">
            <ScoreBar label="Right key" z={dR.z} limit={LIMIT} />
            <ScoreBar label={`Wrong key (${KEY + 1})`} z={dW.z} limit={LIMIT} />
          </div>
          <p className="u-cap">S for the wrong key is only {dW.S}. {dR.m} inner pixels were used. S ÷ (4 × {dR.m}) = {f2(dR.score)}, close to the strength {STRENGTH}.</p>
        </>
      )
      break
    case "limit":
      body = (
        <>
          <Histogram />
          <p className="u-cap">Scores of 1000 wrong keys on the marked picture, as a count in each half-step of z, with the bell curve drawn over them. Chance alone gives a score above {f2(LIMIT)} about once in {(1 / ALPHA).toLocaleString("en")}: the area of the bell curve beyond it is {normalTail(LIMIT).toExponential(2)}.</p>
        </>
      )
      break
    default: {
      const rows = runAttacks(STRENGTH)
      body = (
        <>
          <div className="wm-tablewrap">
            <table className="wm-table">
              <thead><tr><th scope="col">Attack</th><th scope="col" className="n">Score</th><th scope="col">Result</th></tr></thead>
              <tbody>
                {rows.filter((r) => ["none", "bright", "noise16", "noise32", "round16", "jpeg90", "jpeg50", "half", "cut-unknown", "cut-known", "resize", "blur", "remove"].includes(r.id)).map((r) => (
                  <tr key={r.id}><td>{r.short}</td><td className="n">{f2(r.z)}</td><td>{r.z > r.limit ? "found" : "not found"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="u-cap">Strength {STRENGTH}, limit {f2(LIMIT)}.</p>
        </>
      )
    }
  }
  return <div className="wm-fig">{body}</div>
}

export const WmScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={WmFigure}>{children}</Scrolly>
