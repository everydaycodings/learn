"use client"
// Lab: two messages locked with the same pad. The reader drags a guessed word across; only the XOR of the two ciphertexts is used.
import { useId, useMemo, useState } from "react"
import { REUSE, crib, encrypt, isLetterOrSpace, leak, show, text } from "@/lib/otp"
import { Row } from "./parts"

const C1 = encrypt(text(REUSE.m1), REUSE.pad)!, C2 = encrypt(text(REUSE.m2), REUSE.pad)!
const LEAK = leak(C1, C2) // the pad is not used below this line
const N = LEAK.length

export function OtpCrib() {
  const uid = useId()
  const [guess, setGuess] = useState(" THE ")
  const [about, setAbout] = useState<1 | 2>(1)
  const [at, setAt] = useState(0)
  const g = text(guess)
  const room = Math.max(0, N - g.length)
  const pos = Math.min(at, room)
  const scan = useMemo(() => Array.from({ length: room + 1 }, (_, p) => {
    const out = crib(LEAK, g, p)
    return { p, out, readable: g.length > 0 && out.every(isLetterOrSpace) }
  }), [guess]) // eslint-disable-line react-hooks/exhaustive-deps
  const here = scan[pos]
  const other = about === 1 ? 2 : 1
  const filled = Array.from({ length: N }, (_, i) => (g.length && i >= pos && i < pos + g.length ? show([here.out[i - pos]]) : "·")).join("")
  const hits = scan.filter((s) => s.readable).length

  return (
    <section className="otp-fig u-panel" aria-label="Crib dragging on two messages locked with the same pad">
      <Row label="Locked message 1" bytes={C1} tone="lock" className="otp-w" />
      <Row label="Locked message 2" bytes={C2} tone="lock" className="otp-w" />
      <Row label="Both XORed together (this is all the lab uses)" bytes={LEAK} tone="data" className="otp-w" />
      <div className="otp-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-g`}>A word you guess is in the message</label>
          <input id={`${uid}-g`} className="otp-text" value={guess} maxLength={8} spellCheck={false} autoComplete="off" onChange={(e) => setGuess(e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-a`}>Your guess is part of</label>
          <select id={`${uid}-a`} value={about} onChange={(e) => setAbout(Number(e.target.value) as 1 | 2)}>
            <option value={1}>message 1</option>
            <option value={2}>message 2</option>
          </select>
        </div>
      </div>
      <div className="u-field">
        <label htmlFor={`${uid}-p`}>Drag it along: starts at position {pos} of {N - 1}</label>
        <input id={`${uid}-p`} className="u-range" type="range" min={0} max={room} value={pos} onChange={(e) => setAt(Number(e.target.value))} aria-valuetext={`position ${pos}`} />
      </div>
      <p className="otp-read" role="status" aria-live="polite">
        {g.length === 0 ? "Type a word to guess." : (
          <>If message {about} has <b className="otp-mono">“{show(g)}”</b> at position {pos}, then message {other} reads <b className="otp-mono">“{show(here.out)}”</b> there. {here.readable ? "That is made of letters and spaces, so the guess may be right." : "That is not made of letters and spaces, so the guess is wrong at this position."}</>
        )}
      </p>
      <p className="u-cap">Message {other}, so far (a dot is a space or a byte not yet read): <span className="otp-mono">{filled}</span></p>
      <p className="u-cap">{g.length ? `${hits} of ${scan.length} positions give letters and spaces only.` : ""} Marked positions are worth a closer look.</p>
      <ol className="otp-scan otp-mono" aria-label="Every position for this guess">
        {scan.map((s) => (
          <li key={s.p} className={`${s.readable ? "is-read" : ""}${s.p === pos ? " is-here" : ""}`}>
            <span>{s.p}</span><span>{show(s.out).replace(/ /g, "\u00b7")}</span><span>{s.readable ? "readable" : ""}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
