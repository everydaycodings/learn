"use client"
// Figure for the level 2 scrolly. `show` is one of counts, pair, after, number, window, noisy.
import { Scrolly } from "../scrolly"
import { COVERS, histogram, pairsTest, progressive, randomBits, reach, replaceBits } from "@/lib/detect"
import { CurveChart, PairChart, PairLegend } from "./charts"
import "./dt.css"

const quiet = COVERS.quiet.make()
const hiddenAll = replaceBits(quiet, randomBits(quiet.length, 5))
const before = histogram(quiet), after = histogram(hiddenAll)
const lesson = COVERS.lesson.make()
const lessonHist = histogram(lesson)
const [A, B] = [80, 96] // the range of values drawn
const tBefore = pairsTest(quiet), tAfter = pairsTest(hiddenAll), tLesson = pairsTest(lesson)
const payload = 1152
const curve = progressive(replaceBits(quiet, randomBits(payload, 5)))
const f3 = (x: number) => x.toFixed(3)

function body(show: string) {
  switch (show) {
    case "counts":
      return (
        <>
          <PairChart counts={before} from={A} to={B} label={`How many times each value from ${A} to ${B - 1} occurs in the quiet picture, in pairs`} />
          <PairLegend />
          <figcaption>The quiet picture. In every pair the two counts differ, sometimes a lot: {before[80]} values are 80 and {before[81]} are 81; {before[84]} are 84 and {before[85]} are 85.</figcaption>
        </>
      )
    case "pair":
      return (
        <>
          <p className="u-cap"><b>Before:</b> the pair 80, 81</p>
          <PairChart counts={before} from={80} to={82} label={`Before hiding: ${before[80]} values are 80 and ${before[81]} are 81`} />
          <p className="u-cap"><b>After hiding random bits in every value:</b> the same pair</p>
          <PairChart counts={after} from={80} to={82} label={`After hiding: ${after[80]} values are 80 and ${after[81]} are 81`} />
          <figcaption>The {before[80] + before[81]} values that were 80 or 81 each got a random last bit. About half became 80 and half 81, so the two counts moved to the same height: {after[80]} and {after[81]}, still {after[80] + after[81]} in all.</figcaption>
        </>
      )
    case "after":
      return (
        <>
          <PairChart counts={after} from={A} to={B} label={`The same values after hiding random bits in every value: in every pair the two counts are close`} />
          <PairLegend />
          <figcaption>After hiding, the pairs are level. Hiding cannot tell the two members of a pair apart, because it only chooses the last bit, and the last bit is the only thing that separates them.</figcaption>
        </>
      )
    case "number":
      return (
        <>
          <div className="dt-tablewrap">
            <table className="dt-table">
              <caption className="sr-only">The statistic for the two pictures</caption>
              <thead><tr><th scope="col">Picture</th><th scope="col" className="num">Statistic</th><th scope="col" className="num">Pairs used</th><th scope="col" className="num">p</th></tr></thead>
              <tbody>
                <tr><th scope="row">Quiet, clean</th><td className="num">{tBefore.chi2.toFixed(1)}</td><td className="num">{tBefore.bins}</td><td className="num">{f3(tBefore.p!)}</td></tr>
                <tr><th scope="row">Quiet, every value hidden</th><td className="num">{tAfter.chi2.toFixed(1)}</td><td className="num">{tAfter.bins}</td><td className="num">{f3(tAfter.p!)}</td></tr>
              </tbody>
            </table>
          </div>
          <figcaption>The statistic adds up, over the pairs, how far the first count is from the mean, squared, divided by the mean. Clean: {tBefore.chi2.toFixed(1)}, far above what level pairs would give. Hidden: {tAfter.chi2.toFixed(1)}, about half the number of pairs minus one ({tAfter.df}), which is what level pairs give. p turns each into a chance between 0 and 1.</figcaption>
        </>
      )
    case "window":
      return (
        <>
          <CurveChart points={curve.map((w) => ({ end: w.end, p: w.test.p }))} total={quiet.length} edge={payload} label={`p of the pairs test on the first n values, for 16 values of n. It is high up to ${payload} and near 0 after.`} />
          <figcaption>A message of {payload} bits is hidden from the top of the quiet picture. The test is run on the first n values, for 16 sizes of n (across, in values). p stays high while n is inside the message, and falls when n passes its end, marked by the line. The last window with p of at least 0.5 is {reach(curve)}, which is the message length.</figcaption>
        </>
      )
    default: // noisy
      return (
        <>
          <PairChart counts={lessonHist} from={120} to={136} label="How many times each value from 120 to 135 occurs in the lesson's picture, in pairs" />
          <PairLegend />
          <figcaption>The lesson&apos;s own picture has noise on every value, and the pairs are almost level before anything is hidden: p is {f3(tLesson.p!)} on the clean picture, the middle of the range. The test has little to find.</figcaption>
        </>
      )
  }
}

function DetectFigure({ show }: { show: string; cycle: boolean }) {
  return <figure className="scr-f dt-fig" role="group" aria-label="How hiding changes the pairs of values">{body(show)}</figure>
}

export const DetectScrolly = ({ children }: { children: React.ReactNode }) => <Scrolly Figure={DetectFigure}>{children}</Scrolly>
