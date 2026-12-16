"use client"

import { useId, useState } from "react"
import { caesar } from "@/lib/cipher"

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")
const STEP = 360 / 26
const C = 150

function ring(r: number) {
  return ABC.map((ch, i) => {
    const a = i * STEP
    return (
      <text key={ch} x={C} y={C - r} transform={`rotate(${a} ${C} ${C})`} textAnchor="middle" dominantBaseline="central">
        {ch}
      </text>
    )
  })
}

export function Plate() {
  const id = useId()
  const [text, setText] = useState("Attack at dawn")
  const [shift, setShift] = useState(3)
  const cipher = caesar(text, shift)
  const shifted = caesar("ABCDEFGHIJKLMNOPQRSTUVWXYZ", shift).split("")

  return (
    <figure className="fg-deep border fg-hair p-5 sm:p-8">
      <div className="grid gap-8 md:grid-cols-[minmax(0,20rem)_1fr] md:items-center">
        <svg viewBox="0 0 300 300" role="img" aria-label={`Cipher wheel set to a shift of ${shift}: A on the inner ring sits under ${ABC[shift]} on the outer ring.`} className="mx-auto w-full max-w-80">
          <circle cx={C} cy={C} r="144" fill="none" stroke="var(--fg-brass)" strokeWidth="1.5" />
          <circle cx={C} cy={C} r="110" fill="none" stroke="var(--fg-rule)" strokeWidth="1" />
          <circle cx={C} cy={C} r="72" fill="none" stroke="var(--fg-brass)" strokeWidth="1.5" />
          <g fill="var(--fg-ink)" fontSize="15" fontWeight="700" style={{ fontFamily: "var(--font-fg-body)" }}>{ring(127)}</g>
          <g className="fg-wheel-inner" style={{ transform: `rotate(${-shift * STEP}deg)` }}>
            <g fill="var(--fg-brass)" fontSize="14" style={{ fontFamily: "var(--font-fg-display)" }}>{ring(91)}</g>
          </g>
          <path d="M150 2 l-7 -2 h14 z" fill="var(--fg-brass)" />
          <text x={C} y={C} textAnchor="middle" dominantBaseline="central" fill="var(--fg-ink)" fontSize="30" style={{ fontFamily: "var(--font-fg-display)" }}>
            +{shift}
          </text>
        </svg>

        <div className="min-w-0 space-y-5">
          <div>
            <label htmlFor={`${id}-t`} className="fg-dim block text-sm">Your message</label>
            <input
              id={`${id}-t`}
              value={text}
              maxLength={60}
              onChange={(e) => setText(e.target.value)}
              className="mt-1 w-full border-b-2 border-(--fg-brass) bg-transparent py-2 text-xl outline-offset-4 placeholder:text-(--fg-dim)"
              placeholder="Type anything"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div>
            <label htmlFor={`${id}-s`} className="fg-dim flex justify-between text-sm">
              <span>Shift each letter by</span>
              <span className="fg-num fg-brass font-bold">{shift}</span>
            </label>
            <input id={`${id}-s`} type="range" min={0} max={25} value={shift} onChange={(e) => setShift(+e.target.value)} className="fg-range mt-2 w-full" />
          </div>
          <p className="fg-display break-words text-3xl leading-tight sm:text-4xl" aria-live="polite">
            <span className="sr-only">Ciphertext: </span>
            {cipher || <span className="fg-dim">Nothing to shift yet</span>}
          </p>
          <p className="fg-dim fg-mono break-all text-xs tracking-widest" aria-label="Alphabet mapping">
            <span className="sr-only">Plain alphabet then shifted: </span>
            {ABC.join("")}
            <br />
            {shifted.join("")}
          </p>
        </div>
      </div>
      <figcaption className="fg-dim mt-6 border-t fg-hair pt-3 text-sm">
        <b className="fg-brass">Plate 1:</b> a Caesar shift. Turn the inner ring so A sits under the shift letter; every letter you type is swapped for the one beneath it. Only 26 settings exist, so it is easy to break, which is where the real ciphers begin.
      </figcaption>
    </figure>
  )
}
