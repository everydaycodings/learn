"use client"
// The figure for the "how it works" scrolly. `show` is one of: numbers, substitution, survive, vigenere, flat, columns.
import type { ReactNode } from "react"
import { FACTORIAL_26, KEYBOARD, KEYWORD, SHIFT, SHORT, columns, crackCaesar, ioc, lettersOnly, shiftLetter, substitute, vigenere } from "@/lib/classical"
import { Scrolly } from "../scrolly"
import { Bars } from "./bars"
import { TEXTS, englishAt, letter, share, top } from "./data"
import "./classical.css"

const grouped = (n: bigint) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")
const num = (ch: string) => ch.charCodeAt(0) - 65

function Numbers() {
  const rows = ["M", "E", "T", "X"] // X is there to show the wrap
  return (
    <table className="cls-table cls-calc">
      <caption className="u-cap">Shift {SHIFT}, step by step</caption>
      <thead><tr><th scope="col">Letter</th><th scope="col">Number</th><th scope="col">+ {SHIFT}</th><th scope="col">mod 26</th><th scope="col">Letter</th></tr></thead>
      <tbody>
        {rows.map((c) => <tr key={c}><td className="mono">{c}</td><td className="num">{num(c)}</td><td className="num">{num(c) + SHIFT}</td><td className="num">{(num(c) + SHIFT) % 26}</td><td className="mono"><b>{shiftLetter(c, SHIFT)}</b></td></tr>)}
      </tbody>
    </table>
  )
}

function Substitution() {
  return (
    <div className="cls-sub">
      <p className="u-cap">Key: each letter has its own partner</p>
      {[0, 13].map((from) => (
        <div key={from} className="cls-pair mono" aria-label={`Letters ${letter(from)} to ${letter(from + 12)} and their partners`}>
          {Array.from({ length: 13 }, (_, i) => <span key={i}><i>{letter(from + i)}</i><b>{KEYBOARD[from + i]}</b></span>)}
        </div>
      ))}
      <p className="cls-calc-line">{SHORT} → <b className="mono">{substitute(SHORT, KEYBOARD)}</b></p>
      <p className="u-cap">Possible keys: 26 × 25 × 24 × … × 1 = <b className="num">{grouped(FACTORIAL_26)}</b></p>
    </div>
  )
}

function Survive() {
  const p = share(TEXTS.plain), s = share(TEXTS.substitution)
  return (
    <div className="cls-stack">
      <p className="u-cap">Plain English: tallest letter {letter(top(p))}</p>
      <Bars shares={p} hot={top(p)} label={`Letter counts of the plain paragraph. The tallest is ${letter(top(p))}.`} />
      <p className="u-cap">After substitution: tallest letter {letter(top(s))}</p>
      <Bars shares={s} hot={top(s)} tone="lock" label={`Letter counts after substitution. The tallest is ${letter(top(s))}.`} />
    </div>
  )
}

function Vig() {
  const letters = lettersOnly(SHORT), out = lettersOnly(vigenere(SHORT, KEYWORD))
  return (
    <div className="cls-vig mono" role="table" aria-label={`${SHORT} locked with the key ${KEYWORD}`}>
      {[["Message", letters], ["Key", Array.from(letters, (_, i) => KEYWORD[i % KEYWORD.length]).join("")], ["Moves by", Array.from(letters, (_, i) => String(num(KEYWORD[i % KEYWORD.length]))).join(",")], ["Locked", out]].map(([label, row], r) => (
        <div key={label} role="row" className={r === 3 ? "is-out" : r === 1 ? "is-key" : undefined}>
          <span className="u-cap" role="rowheader">{label}</span>
          {(r === 2 ? row.split(",") : Array.from(row)).map((c, i) => <span key={i} role="cell">{c}</span>)}
        </div>
      ))}
    </div>
  )
}

function Flat() {
  const c = share(TEXTS.caesar), v = share(TEXTS.vigenere)
  return (
    <div className="cls-stack">
      <p className="u-cap">One shift (Caesar): coincidence index {ioc(TEXTS.caesar).toFixed(4)}</p>
      <Bars shares={c} label="Letter counts after a Caesar shift: tall and short bars." tone="lock" />
      <p className="u-cap">Vigenère, key {KEYWORD}: coincidence index {ioc(TEXTS.vigenere).toFixed(4)}</p>
      <Bars shares={v} label="Letter counts after Vigenère: the bars are much more even." tone="lock" />
    </div>
  )
}

function Columns() {
  const ct = TEXTS.vigenere, n = KEYWORD.length
  const col = columns(ct, n)[0], k = crackCaesar(col)
  const rows = Array.from({ length: 6 }, (_, r) => ct.slice(r * n, r * n + n))
  return (
    <div className="cls-stack">
      <div className="cls-cols mono" role="table" aria-label={`The first ${rows.length * n} letters in rows of ${n}`}>
        {rows.map((r, i) => <div key={i} role="row">{Array.from(r, (c, j) => <span key={j} role="cell" className={j === 0 ? "is-col" : undefined}>{c}</span>)}</div>)}
      </div>
      <p className="u-cap">Column 1 ({col.length} letters), English slid by {k}</p>
      <Bars shares={share(col)} marks={englishAt(k)} tone="lock" label={`Letter counts of column 1 with English slid by ${k}. They line up.`} />
      <p className="u-cap">Best shift {k} is the letter <b className="mono">{letter(k)}</b>, the first letter of the key.</p>
    </div>
  )
}

const TITLES: Record<string, string> = { numbers: "Letters as numbers", substitution: "A key with a partner for every letter", survive: "Counting survives renaming", vigenere: "Several Caesars in turn", flat: "Why the counts go flat", columns: "Every fifth letter is one Caesar" }

function Figure({ show }: { show: string; cycle: boolean }) {
  const body: Record<string, ReactNode> = { numbers: <Numbers />, substitution: <Substitution />, survive: <Survive />, vigenere: <Vig />, flat: <Flat />, columns: <Columns /> }
  return (
    <figure className="scr-f cls-f" role="group" aria-label={TITLES[show]}>
      <figcaption>{TITLES[show]}</figcaption>
      {body[show]}
    </figure>
  )
}

export function ClsScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
