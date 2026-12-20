"use client"
// Level 4 break-it lab: crack the Vigenère paragraph in two steps (key length, then each column), with a slider for how much text you have.
import { useId, useMemo, useState } from "react"
import { KEYWORD, columns, countLetters, crackCaesar, ioc, keyLengthScores, scoreShift, vigenere } from "@/lib/classical"
import { Bars } from "./bars"
import { TEXTS, englishAt, letter } from "./data"
import "./classical.css"

const CT = TEXTS.vigenere
const MOST = 12
const ENGLISH_IOC = 0.0656
const FLAT_IOC = 1 / 26

export function CrackLab() {
  const uid = useId()
  const [used, setUsed] = useState(CT.length)
  const [n, setN] = useState(1)
  const [col, setCol] = useState(0)
  const r = useMemo(() => {
    const text = CT.slice(0, used)
    const iocs = keyLengthScores(text, MOST)
    const cols = columns(text, n)
    const shifts = cols.map(crackCaesar)
    const key = shifts.map(letter).join("")
    const plain = vigenere(text, key, true)
    const fit = scoreShift(countLetters(plain), 0) / plain.length
    return { text, iocs, cols, shifts, key, plain, fit }
  }, [used, n])
  const c = Math.min(col, n - 1)
  const peak = Math.max(...r.iocs)
  const bestLen = r.iocs.findIndex((v) => v >= peak - 0.006) + 1
  const hit = r.key === KEYWORD
  const verdict = hit
    ? `The key is ${r.key}, the keyword that locked the message. The text reads as English.`
    : r.key === KEYWORD.repeat(r.key.length / KEYWORD.length)
      ? `Key ${r.key} is ${KEYWORD} repeated. A multiple of the real key length works too, so take the shortest length that works.`
      : r.fit >= 58
      ? `Key ${r.key} gives text that mostly reads as English, but it is not the key that was used. With ${used} letters some column has too few to be sure.`
      : `Key ${r.key} gives gibberish (match ${r.fit.toFixed(1)}; English scores about 66). ${n === bestLen ? "This length looks right, so some columns are too short to count." : `Try length ${bestLen}, where the columns look most like English.`}`
  const H = 40

  return (
    <section className="cls-lab u-panel" aria-label="Break the Vigenère cipher">
      <div className="cls-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-u`}>Letters of ciphertext you have: {used}</label>
          <input id={`${uid}-u`} className="u-range" type="range" min={40} max={CT.length} step={1} value={used} onChange={(e) => setUsed(+e.target.value)} aria-valuetext={`${used} letters`} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-n`}>Step 1: key length you try: {n}</label>
          <input id={`${uid}-n`} className="u-range" type="range" min={1} max={MOST} value={n} onChange={(e) => setN(+e.target.value)} aria-valuetext={`key length ${n}`} />
        </div>
      </div>

      <figure className="cls-fig">
        <svg className="cls-bars cls-lock" viewBox="0 0 260 90" role="img" aria-label={`Average coincidence index of the columns for key lengths 1 to ${MOST}. Real English is about ${ENGLISH_IOC}, random letters about ${FLAT_IOC.toFixed(4)}. Highest at length ${r.iocs.indexOf(peak) + 1}.`}>
          <line x1="0" x2="260" y1="70.5" y2="70.5" className="cls-axis" />
          {(() => { const y = (v: number) => Math.round((70 - (v / 0.07) * H) * 10) / 10; return (<>
            <line x1="0" x2="260" y1={y(ENGLISH_IOC)} y2={y(ENGLISH_IOC)} className="cls-mark" />
            {r.iocs.map((v, i) => (
              <g key={i} className={i + 1 === n ? "is-hot" : undefined}>
                <rect x={i * 21.6 + 2} width="17.6" y={y(v)} height={Math.round((70 - y(v)) * 10) / 10} className="cls-bar" />
                <text x={i * 21.6 + 10.8} y="84" textAnchor="middle" className="cls-ltr">{i + 1}</text>
              </g>
            ))}
          </>) })()}
        </svg>
        <figcaption className="u-cap">Average coincidence index for each key length (the line is English, {ENGLISH_IOC}; random letters give {FLAT_IOC.toFixed(4)}). Your length is outlined. At {n}: <b className="num">{r.iocs[n - 1].toFixed(4)}</b>.</figcaption>
      </figure>

      <div className="cls-colpick">
        <p className="u-cap">Step 2: each column is a Caesar cipher. Best shift per column:</p>
        <div className="cls-keyrow" role="group" aria-label="Choose a column to look at">
          {r.shifts.map((s, i) => (
            <button key={i} type="button" className="u-btn-quiet mono" aria-pressed={c === i} onClick={() => setCol(i)} aria-label={`Column ${i + 1}, letter ${letter(s)}, ${r.cols[i].length} letters`}>{letter(s)}</button>
          ))}
        </div>
        <Bars shares={countLetters(r.cols[c]).map((v) => v / (r.cols[c].length || 1))} marks={englishAt(r.shifts[c])} tone="lock" label={`Column ${c + 1} has ${r.cols[c].length} letters. Best shift ${r.shifts[c]}, the letter ${letter(r.shifts[c])}.`} />
        <p className="u-cap">Column {c + 1} has {r.cols[c].length} letters, and English slid by {r.shifts[c]} fits best.</p>
      </div>

      <div className="u-stats" role="group" aria-label="Result">
        <p><b className="num mono">{r.key}</b><span>key found</span></p>
        <p><b className="num">{r.fit.toFixed(1)}</b><span>English match of the result (about 66 is English)</span></p>
        <p><b className="num">{ioc(r.text).toFixed(4)}</b><span>coincidence index of all {used} letters</span></p>
      </div>
      <p className="mono cls-plain" aria-label="First letters of the result">{r.plain.slice(0, 60)}</p>
      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
    </section>
  )
}
