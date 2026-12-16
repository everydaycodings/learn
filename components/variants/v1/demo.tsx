"use client"

import * as React from "react"
import Link from "next/link"
import { caesar, hex } from "@/lib/cipher"

export function Demo() {
  const [text, setText] = React.useState("attack at dawn")
  const [shift, setShift] = React.useState(3)
  const out = caesar(text, shift)
  const id = React.useId()

  return (
    <section aria-labelledby={`${id}-h`} className="nb-sec">
      <h2 id={`${id}-h`}>Hide a message by sliding the alphabet</h2>
      <p className="nb-lede">
        Type anything. Each letter steps along the alphabet by the shift, one cell per place. That is a Caesar cipher: easy
        to break, and the first move in <Link href="/learn/cryptography">Cryptography</Link>.
      </p>
      <div className="nb-demo">
        <aside className="nb-note" aria-live="polite">
          <p className="nb-note-shift">shift {shift >= 0 ? "+" : ""}{shift}</p>
          <svg key={shift} className="nb-diag" viewBox="0 0 2 2" aria-hidden>
            <path d="M0.1 0.1 L1.85 1.85 M1.05 1.85 H1.85 V1.05" pathLength={1} />
          </svg>
          <p className="nb-note-text">
            {shift === 0
              ? "Shift 0 moves nothing, so nothing is hidden."
              : `Every letter moves ${shift} ${shift === 1 ? "place" : "places"} on. Past Z it wraps back to A.`}
          </p>
        </aside>
        <div>
          <label htmlFor={`${id}-t`} className="nb-fieldlabel">Message</label>
          <input
            id={`${id}-t`}
            className="nb-q nb-q--sm"
            value={text}
            maxLength={32}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => setText(e.target.value.replace(/[^\x20-\x7e]/g, ""))}
          />
          <label htmlFor={`${id}-s`} className="nb-fieldlabel">Shift</label>
          <input
            id={`${id}-s`}
            className="nb-range"
            type="range"
            min={0}
            max={25}
            value={shift}
            onChange={(e) => setShift(Number(e.target.value))}
          />
          <div className="nb-cells" aria-hidden>
            {Array.from(text).map((ch, i) => {
              const c = out[i]
              return (
                <div className="nb-pair" key={i} style={{ "--i": i } as React.CSSProperties}>
                  <span key={`${ch}`} className="nb-cell nb-cell--in">{ch === " " ? "" : ch}</span>
                  <span key={`${shift}${c}`} className={`nb-cell nb-cell--out${ch === " " ? " is-blank" : ""}`}>{ch === " " ? "" : c}</span>
                  <span className="nb-hex">{hex(c.charCodeAt(0))}</span>
                </div>
              )
            })}
          </div>
          <p className="nb-sr" aria-live="polite">Ciphertext: {out}</p>
          <p className="nb-hint">Top row is what you typed, filled row is what gets sent, and the small bytes are the sent letters in hex.</p>
        </div>
      </div>
    </section>
  )
}
