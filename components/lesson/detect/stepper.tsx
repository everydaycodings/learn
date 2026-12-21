"use client"
// The pairs-test listing on the step player: choose the picture and how much is hidden, then step through the code.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { COVERS, chiSquareTail, histogram, pairsTest, randomBits, replaceBits } from "@/lib/detect"
import { StepPlayer, type PlayerStep } from "../step-player"
import { Canvas } from "./picture"
import { PairChart, PairLegend } from "./charts"
import { H, W } from "./data"
import "./dt.css"

const f3 = (x: number | null) => (x === null ? "-" : x.toFixed(3))
const PUBLISHED: [number, number, number][] = [[1, 3.841, 0.05], [10, 18.307, 0.05], [30, 43.773, 0.05], [100, 124.342, 0.05]] // NIST/SEMATECH e-Handbook, chi-square critical values

export function DetectStepper({ listings }: { listings: CodeListing[] }) {
  const [id, setId] = useState<"lesson" | "quiet">("quiet")
  const [pct, setPct] = useState(25)
  const cover = useMemo(() => COVERS[id].make(), [id])
  const bits = Math.round((cover.length * pct) / 100)
  const stego = useMemo(() => replaceBits(cover, randomBits(bits, 5)), [cover, bits])
  const [a, b] = id === "quiet" ? [80, 96] : [120, 136]
  const clean = pairsTest(cover), hid = pairsTest(stego), first = pairsTest(stego, 0, Math.max(bits, 1))
  const btn = (on: boolean, set: () => void, text: string) => <button key={text} type="button" className="u-btn-quiet" aria-pressed={on} onClick={set}>{text}</button>

  const steps: PlayerStep[] = [
    { title: "Make the picture", region: "picture",
      figure: <Canvas px={cover} w={W} h={H} label={`The ${id === "quiet" ? "quiet" : "lesson"} picture`} />,
      text: <p>The same scene as the picture lesson. Noise 3 is the lesson&apos;s picture. Noise 1 is a quieter sensor, with {cover.length.toLocaleString("en")} values and the same sky, sun and hills.</p> },
    { title: "Hide random bits", region: "hide",
      figure: <figure className="dt-fig"><Canvas px={stego} w={W} h={H} label="The picture with bits hidden. It looks the same." /><figcaption>{bits.toLocaleString("en")} random bits replace the last bits of the first {bits.toLocaleString("en")} values. {stego.filter((v, i) => v !== cover[i]).length.toLocaleString("en")} values changed.</figcaption></figure>,
      text: <p>Random bits stand for an encrypted message. Replacement writes them over the last bits, the way the picture lesson did. The message <code>MEET AT 6</code> would be 88 bits.</p> },
    { title: "Count the values", region: "histogram",
      figure: <figure className="dt-fig"><PairChart counts={histogram(stego)} from={a} to={b} label={`How many times each value from ${a} to ${b - 1} occurs in the picture with bits hidden`} /><PairLegend /></figure>,
      text: <p>One count for each value from 0 to 255. The chart shows {b - a} of them, in pairs. Over the whole picture, the count of 80 is {histogram(cover)[80]} before and {histogram(stego)[80]} after.</p> },
    { title: "The chi-square tail", region: "tail",
      figure: (
        <div className="dt-tablewrap">
          <table className="dt-table">
            <caption className="sr-only">The tail function against published critical values</caption>
            <thead><tr><th scope="col" className="num">df</th><th scope="col" className="num">x</th><th scope="col" className="num">published</th><th scope="col" className="num">this code</th></tr></thead>
            <tbody>{PUBLISHED.map(([df, x, p]) => <tr key={df}><td className="num">{df}</td><td className="num">{x}</td><td className="num">{p.toFixed(2)}</td><td className="num">{chiSquareTail(x, df).toFixed(4)}</td></tr>)}</tbody>
          </table>
        </div>
      ),
      text: <p>The chance that a chi-square number with this many degrees of freedom (df) is at least x. The table checks it against published critical values, where the chance is 0.05.</p> },
    { title: "Run the pairs test", region: "test",
      figure: (
        <div className="dt-tablewrap">
          <table className="dt-table">
            <caption className="sr-only">The pairs test on the clean picture and the picture with bits hidden</caption>
            <thead><tr><th scope="col">Part tested</th><th scope="col" className="num">Statistic</th><th scope="col" className="num">df</th><th scope="col" className="num">p</th></tr></thead>
            <tbody>
              <tr><th scope="row">Clean, whole picture</th><td className="num">{clean.chi2.toFixed(3)}</td><td className="num">{clean.df}</td><td className="num">{f3(clean.p)}</td></tr>
              <tr><th scope="row">Hidden, whole picture</th><td className="num">{hid.chi2.toFixed(3)}</td><td className="num">{hid.df}</td><td className="num">{f3(hid.p)}</td></tr>
              {bits > 0 && <tr><th scope="row">Hidden, first {bits.toLocaleString("en")} values</th><td className="num">{first.chi2.toFixed(3)}</td><td className="num">{first.df}</td><td className="num">{f3(first.p)}</td></tr>}
            </tbody>
          </table>
        </div>
      ),
      text: <p>p near 1 says the pairs are as level as hiding leaves them. p near 0 says they are clearly unequal. Testing only the part that holds the message gives a much stronger answer than testing the whole picture.</p> },
  ]
  const header = (
    <>
      <fieldset className="dt-ctl">
        <legend>Picture</legend>
        <div className="dt-btns">{btn(id === "quiet", () => setId("quiet"), "Quiet sensor")}{btn(id === "lesson", () => setId("lesson"), "The lesson's picture")}</div>
      </fieldset>
      <fieldset className="dt-ctl">
        <legend>Random bits hidden, from the top</legend>
        <div className="dt-btns">{[0, 25, 100].map((p) => btn(pct === p, () => setPct(p), `${p}%`))}</div>
      </fieldset>
    </>
  )
  return <StepPlayer label="Run the pairs test step by step" listings={listings} steps={steps} header={header} checkedLabel="Run in five languages: same output, and the tail function matches NIST's published critical values" />
}
