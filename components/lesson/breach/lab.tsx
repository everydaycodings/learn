"use client"
// Level 4 lab: what a watcher learns from a plain-hash query, a prefix query, and the size of the reply, with padding on or off.
// A scale model: 200,000 made-up passwords stand in for the real 800 million, so the prefix is 3 characters, not 5.
import { useId, useMemo, useState } from "react"
import { bodyBytes, bucketCount, bucketsOf, corpusHashes, corpusWord, CORPUS_SIZE, fitSet, padRows, paddedLength, sha1Hex, splitHash } from "@/lib/breach"
import "./bp.css"

const fmt = (n: number) => n.toLocaleString("en-US")
const ASKS = ["q1", "q2", "q3", "q4", "q5"]

export function BreakIt() {
  const uid = useId()
  const [hashes, setHashes] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [pw, setPw] = useState("sunshine0")
  const [n, setN] = useState(3)
  const [pad, setPad] = useState(false)

  const build = () => { setBusy(true); setTimeout(() => { setHashes(corpusHashes()); setBusy(false) }, 30) }

  const r = useMemo(() => {
    if (!hashes) return null
    const h = sha1Hex(pw)
    const { prefix } = splitHash(h, n)
    const at = hashes.indexOf(h)
    const buckets = bucketsOf(hashes, n)
    const rows = buckets.get(prefix) ?? []
    const words: string[] = []
    for (let i = 0; i < hashes.length && words.length < 6; i++) if (hashes[i].startsWith(prefix)) words.push(corpusWord(i))
    const real = bodyBytes(rows)
    const sizes = ASKS.map((a) => bodyBytes(padRows(rows, a, n)))
    return { h, prefix, at, rows, words, real, same: fitSet(buckets, real, false), sizes, fits: sizes.map((s) => fitSet(buckets, s, true)), total: bucketCount(n) }
  }, [hashes, pw, n])

  return (
    <section className="u-panel bp-stack" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Compare what a watcher learns from three kinds of query</p>
      <p className="u-cap">A scale model. The real service holds hundreds of millions of hashes and uses 5 characters. This practice corpus holds {fmt(CORPUS_SIZE)} made-up passwords, about 4,000 times fewer, so 3 characters give a crowd of about the same shape.</p>
      {!hashes ? (
        <div className="bp-ctl">
          <button type="button" className="u-btn" onClick={build} disabled={busy}>{busy ? "Building..." : `Build the practice corpus (${fmt(CORPUS_SIZE)} passwords, about a second)`}</button>
        </div>
      ) : (
        <>
          <div className="bp-ctl">
            <div className="u-field">
              <label htmlFor={`${uid}-pw`}>The password being checked</label>
              <input id={`${uid}-pw`} type="text" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" spellCheck={false} />
            </div>
            <div className="u-field">
              <label htmlFor={`${uid}-n`}>Characters sent: {n}</label>
              <input id={`${uid}-n`} type="range" className="u-range" min={1} max={6} step={1} value={n} onChange={(e) => setN(Number(e.target.value))} aria-valuetext={`${n} characters`} />
            </div>
          </div>
          <div className="bp-toggles"><label className="u-toggle"><input type="checkbox" checked={pad} onChange={(e) => setPad(e.target.checked)} /> Ask for padding (Add-Padding: true)</label></div>
          {r && (
            <div className="bp-cols" aria-live="polite">
              <div className="bp-card">
                <h4>Plain-hash query</h4>
                <ul className="mono"><li>sent: {r.h}</li></ul>
                <p className="u-cap">{r.at >= 0 ? `The watcher hashes its own list once, finds this exact hash, and reads the password: ${corpusWord(r.at)}.` : "Not in the watcher's list, but all 40 characters still name this password exactly, and the same one every time it is checked."}</p>
              </div>
              <div className="bp-card">
                <h4>Prefix query, {n} characters</h4>
                <ul className="mono"><li>sent: {r.prefix}</li></ul>
                <p className="u-cap">{fmt(r.rows.length)} of the {fmt(CORPUS_SIZE)} passwords share it, out of {fmt(r.total)} possible prefixes.{r.words.length > 0 ? ` For example: ${r.words.join(", ")}${r.rows.length > r.words.length ? ", and more" : ""}.` : ""} Any of them could be the one.</p>
              </div>
              <div className="bp-card">
                <h4>Size of the reply</h4>
                {!pad ? (
                  <>
                    <ul className="mono"><li>{fmt(r.real)} bytes, every time</li></ul>
                    <p className="u-cap">The watcher cannot read the reply, but it sees its length. Only {fmt(r.same)} of {fmt(r.total)} prefixes give exactly this size, so the size alone cuts the {fmt(r.total)} down to {fmt(r.same)}.</p>
                  </>
                ) : r.rows.length >= 800 ? (
                  <p className="u-cap">At {n} characters the reply already has {fmt(r.rows.length)} rows, more than the 800 to 1,000 that padding aims for, so padding changes nothing here.</p>
                ) : (
                  <>
                    <ul className="mono">{r.sizes.map((s, i) => <li key={ASKS[i]}>ask {i + 1}: {fmt(s)} bytes, {fmt(paddedLength(ASKS[i]))} rows</li>)}</ul>
                    <p className="u-cap">The size now changes on every ask and says only that the reply has 800 to 1,000 rows. {fmt(r.fits[0])} of {fmt(r.total)} prefixes could have produced the first size{r.fits[0] === r.total ? ": every one of them" : ""}.</p>
                  </>
                )}
              </div>
            </div>
          )}
          <p className="u-verdict" role="status">
            {r === null ? "" : r.at >= 0 ? `A plain-hash query gives the password away. A ${n}-character prefix leaves ${fmt(r.rows.length)} candidates.` : `A ${n}-character prefix leaves ${fmt(r.rows.length)} candidates.`}
            {r !== null && (pad ? " Padding hides the size." : ` Without padding the size narrows it to ${fmt(r.same)} prefixes.`)}
          </p>
        </>
      )}
    </section>
  )
}
