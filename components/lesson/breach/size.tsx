"use client"
// Level 2: slide the prefix length and see how the number of buckets, and how many hashes share yours, change.
import { useId, useState } from "react"
import { bucketCount, perBucket, REAL_CORPUS } from "@/lib/breach"
import "./bp.css"

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 })
const bytes = (b: number) => (b >= 1e6 ? `${fmt(b / 1e6)} MB` : b >= 1e3 ? `${fmt(b / 1e3)} KB` : `${fmt(b)} bytes`)

export function PrefixSize() {
  const uid = useId()
  const [n, setN] = useState(5)
  const buckets = bucketCount(n)
  const each = perBucket(REAL_CORPUS, n)
  const ROW = 45 - n // a suffix of 40 minus n characters, a colon, about three digits, a line break
  return (
    <section className="u-panel bp-stack" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Choose how many characters of the hash to send</p>
      <div className="u-field">
        <label htmlFor={`${uid}-n`}>Characters sent: {n}{n === 5 ? " (what the service uses)" : ""}</label>
        <input id={`${uid}-n`} type="range" className="u-range" min={1} max={8} step={1} value={n} onChange={(e) => setN(Number(e.target.value))} aria-valuetext={`${n} characters`} />
      </div>
      <div className="u-stats" aria-live="polite">
        <p><b className="num">{fmt(buckets)}</b><span>different prefixes: 16 to the power {n}</span></p>
        <p><b className="num">{fmt(each)}</b><span>hashes share yours, if the service holds 800 million</span></p>
        <p><b className="num">{bytes(each * ROW)}</b><span>in one reply, at about {ROW} bytes a row</span></p>
      </div>
      <p className="u-verdict" role="status">
        {each < 2
          ? `At ${n} characters a prefix points at almost one hash. The service would know your password nearly as well as if you had sent it.`
          : each < 100
            ? `At ${n} characters the crowd is about ${fmt(each)} hashes. The reply is tiny, but the service learns much more about you.`
            : `At ${n} characters you hide among about ${fmt(each)} hashes, and every check downloads about ${bytes(each * ROW)}.`}
      </p>
    </section>
  )
}
