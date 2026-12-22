// Computed tables for the how level: search sizes, averaging, and the other channels. Server-safe, no state.
import { samplesNeeded, searchSizes } from "@/lib/timing"
import "./timing.css"

const n = (x: number) => x.toLocaleString("en-US")

/** A 4-character tag from 36 symbols, and a 6-byte tag, searched whole or one position at a time. */
export function SearchTable() {
  const a = searchSizes(36, 4), b = searchSizes(256, 6)
  return (
    <div className="tm-scroll">
      <table className="tm-tbl">
        <caption>Guesses needed in the worst case, with and without a step count to read</caption>
        <thead><tr><th scope="col">Tag</th><th scope="col">Only a yes or no</th><th scope="col">Also the number of leading characters right</th></tr></thead>
        <tbody>
          <tr><td className="tm-name">4 characters, 36 symbols each</td><td className="num">{n(a.whole)}</td><td className="num">{n(a.byPosition)}</td></tr>
          <tr><td className="tm-name">6 bytes, 256 values each</td><td className="num">{n(b.whole)}</td><td className="num">{n(b.byPosition)}</td></tr>
        </tbody>
      </table>
    </div>
  )
}

const NOISE = [10, 50, 500]
/** Averaging: how many readings it takes to see a gap of 2 units under noise of 10, 50 and 500 units. */
export function NoiseTable() {
  return (
    <div className="tm-scroll">
      <table className="tm-tbl">
        <caption>Readings needed to tell two averages 2 units apart (made-up units, to show the shape)</caption>
        <thead><tr><th scope="col">Noise in one reading</th><th scope="col">Readings to average</th></tr></thead>
        <tbody>{NOISE.map((x) => (<tr key={x}><td className="tm-name num">{x}</td><td className="num">{n(samplesNeeded(x, 2))}</td></tr>))}</tbody>
      </table>
    </div>
  )
}

export function ChannelsTable() {
  return (
    <div className="tm-scroll">
      <table className="tm-tbl">
        <caption>Where a secret can change how long something takes</caption>
        <thead><tr><th scope="col">Cause</th><th scope="col">What depends on the secret</th><th scope="col">The fix, in outline</th></tr></thead>
        <tbody>
          <tr><td className="tm-name">A branch or early exit</td><td>Whether the loop stops, or which side of an <code>if</code> runs</td><td>Do the same steps either way, and combine results with XOR, OR and AND</td></tr>
          <tr><td className="tm-name">A table lookup</td><td>Which table entry is read, so which part of the processor&apos;s cache is touched</td><td>Avoid tables indexed by a secret</td></tr>
          <tr><td className="tm-name">Square-and-multiply</td><td>An extra multiplication runs only for a 1 bit of the key</td><td>Do a fixed pattern of operations whatever the bit</td></tr>
          <tr><td className="tm-name">A slow instruction</td><td>Some multiply and divide instructions take longer for some operands</td><td>Avoid them on secret values, or use code known to take fixed time</td></tr>
        </tbody>
      </table>
    </div>
  )
}
