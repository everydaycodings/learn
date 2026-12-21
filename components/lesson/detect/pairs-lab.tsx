"use client"
// Level 4 lab: hide random bits in a picture of your choice, by replacing or by adding and subtracting 1, and see which detectors notice.
import { useId, useMemo, useState } from "react"
import { KEY, keyedOrder } from "@/lib/stego"
import { COVERS, LIMIT, matchBits, progressive, randomBits, replaceBits, rsAnalysis, speckles, type CoverId } from "@/lib/detect"
import { CurveChart } from "./charts"
import "./dt.css"

const IDS: CoverId[] = ["lesson", "quiet", "smooth"]
const covers = Object.fromEntries(IDS.map((id) => [id, COVERS[id].make()])) as Record<CoverId, number[]>
const orders = Object.fromEntries(IDS.map((id) => [id, keyedOrder(covers[id].length, KEY)])) as Record<CoverId, number[]>

function readings(px: number[], id: CoverId) {
  const curve = progressive(px)
  const maxP = Math.max(0, ...curve.map((w) => w.test.p ?? 0))
  const rs = rsAnalysis(px, COVERS[id].channels).p
  const sp = COVERS[id].channels === 3 ? speckles(px) : null
  return { curve, maxP, rs, sp, pairsAlarm: maxP > LIMIT.pairs, rsAlarm: rs === null ? false : rs > LIMIT.rs, spAlarm: sp === null ? false : sp > LIMIT.speckles }
}
const status = (clean: boolean, hidden: boolean, any: boolean) => (!any ? "has nothing to find" : clean ? "cannot tell: it flags the clean picture too" : hidden ? "catches it" : "misses it")

export function PairsLab() {
  const uid = useId()
  const [id, setId] = useState<CoverId>("quiet")
  const [how, setHow] = useState<"replace" | "match">("replace")
  const [spread, setSpread] = useState(false)
  const [pct, setPct] = useState(25)
  const cover = covers[id]
  const bitsN = Math.round((cover.length * pct) / 100)
  const clean = useMemo(() => readings(cover, id), [cover, id])
  const hidden = useMemo(() => {
    const bits = randomBits(bitsN, 5)
    const order = spread ? orders[id] : undefined
    return readings(how === "replace" ? replaceBits(cover, bits, order) : matchBits(cover, bits, 7, order), id)
  }, [cover, id, bitsN, how, spread])
  const colour = COVERS[id].channels === 3
  const rows = [
    { name: "Pairs scan", c: clean.maxP.toFixed(3), h: hidden.maxP.toFixed(3), ca: clean.pairsAlarm, ha: hidden.pairsAlarm, rule: `alarm above ${LIMIT.pairs}`, any: true },
    { name: "RS estimate", c: clean.rs === null ? "no answer" : clean.rs.toFixed(3), h: hidden.rs === null ? "no answer" : hidden.rs.toFixed(3), ca: clean.rsAlarm, ha: hidden.rsAlarm, rule: `alarm above ${LIMIT.rs}`, any: true },
    { name: "Isolated bits", c: clean.sp === null ? "-" : String(clean.sp), h: hidden.sp === null ? "-" : String(hidden.sp), ca: clean.spAlarm, ha: hidden.spAlarm, rule: `alarm above ${LIMIT.speckles}`, any: colour },
  ]
  const said = bitsN === 0 ? "Nothing is hidden. Move the slider to hide something." : rows.map((r) => `${r.name} ${status(r.ca, r.ha, r.any)}.`).join(" ")
  const btn = (on: boolean, set: () => void, text: string) => <button key={text} type="button" className="u-btn-quiet" aria-pressed={on} onClick={set}>{text}</button>
  return (
    <section className="dt-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Hide random bits and see which detectors notice</p>
      <div className="dt-ctl is-two">
        <fieldset className="dt-ctl">
          <legend>Picture</legend>
          <div className="dt-btns">{IDS.map((x) => btn(id === x, () => setId(x), COVERS[x].name))}</div>
        </fieldset>
        <fieldset className="dt-ctl">
          <legend>How the bits go in</legend>
          <div className="dt-btns">
            {btn(how === "replace", () => setHow("replace"), "Replace the last bit")}
            {btn(how === "match", () => setHow("match"), "Add or subtract 1")}
          </div>
        </fieldset>
        <fieldset className="dt-ctl">
          <legend>Where they go</legend>
          <div className="dt-btns">
            {btn(!spread, () => setSpread(false), "From the top")}
            {btn(spread, () => setSpread(true), "Spread by a key")}
          </div>
        </fieldset>
        <div className="u-field">
          <label htmlFor={`${uid}-p`}>Hidden: {bitsN.toLocaleString("en")} random bits, {pct}% of the {cover.length.toLocaleString("en")} values</label>
          <input id={`${uid}-p`} className="u-range" type="range" min={0} max={100} step={5} value={pct} onChange={(e) => setPct(+e.target.value)} aria-valuetext={`${pct} percent, ${bitsN} bits`} />
        </div>
      </div>
      <div className="dt-tablewrap">
        <table className="dt-table">
          <caption className="sr-only">What each detector reads on the clean picture and on the picture with bits hidden</caption>
          <thead><tr><th scope="col">Detector</th><th scope="col" className="num">Clean picture</th><th scope="col" className="num">With bits hidden</th><th scope="col">Rule</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td className="num">{r.c}{r.ca ? " (alarm)" : ""}</td>
                <td className="num">{r.h}{r.ha ? " (alarm)" : ""}</td>
                <td>{r.any ? r.rule : "colour pictures only"}</td>
                <td>{bitsN === 0 ? "-" : status(r.ca, r.ha, r.any)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figure className="dt-fig">
        <CurveChart points={hidden.curve.map((w) => ({ end: w.end, p: w.test.p }))} total={cover.length} edge={!spread && bitsN > 0 ? bitsN : undefined} label={`p of the pairs test on the first n values for 16 values of n, on the picture with ${bitsN} bits hidden`} />
        <figcaption>The pairs scan on the picture with bits hidden: p for the first n values (across, in values). {!spread && bitsN > 0 ? "The vertical line is the end of the hidden bits." : ""} The scan&apos;s score is the highest point: {hidden.maxP.toFixed(3)}.</figcaption>
      </figure>
      <p className="u-verdict" aria-live="polite">{said}</p>
    </section>
  )
}
