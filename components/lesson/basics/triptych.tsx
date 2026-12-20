"use client"
// Level 1 figure: one message, encoded, hashed and encrypted, and an "undo" for each.
import { useId, useMemo, useState } from "react"
import { DEMO_KEY, MESSAGE_TEXT, base64Decode, base64Encode, demoNonce, fromText, open, seal, sha256, textOf, toHex } from "@/lib/basics"
import "./basics.css"

export function Triptych() {
  const uid = useId()
  const [text, setText] = useState(MESSAGE_TEXT)
  const [guess, setGuess] = useState("Hi Rob")
  const [undone, setUndone] = useState<"" | "encoded" | "wrong" | "right">("")

  const bytes = useMemo(() => fromText(text), [text])
  const encoded = useMemo(() => base64Encode(bytes), [bytes])
  const hash = useMemo(() => toHex(sha256(bytes)), [bytes])
  const sealed = useMemo(() => seal(bytes, DEMO_KEY, demoNonce(1)), [bytes])
  const blob = toHex([...sealed.nonce, ...sealed.ct, ...sealed.tag])
  const guessHash = useMemo(() => toHex(sha256(fromText(guess))), [guess])

  const edit = (v: string) => { setText(v); setUndone("") }
  const decoded = undone === "encoded" ? base64Decode(encoded) : null
  const opened = open(sealed, DEMO_KEY)
  const wrongTry = open(sealed, Array<number>(16).fill(0)) // a key of all zeros: a guess

  return (
    <figure className="bsc-fig u-panel">
      <div className="bsc-ctl">
        <div className="u-field bsc-msg">
          <label htmlFor={`${uid}-msg`}>Your message</label>
          <input id={`${uid}-msg`} value={text} maxLength={30} spellCheck={false} autoComplete="off" onChange={(e) => edit(e.target.value)} />
        </div>
      </div>

      <div className="bsc-cards">
        <section className="bsc-card" aria-labelledby={`${uid}-h1`}>
          <h4 id={`${uid}-h1`}>Encoded</h4>
          <p className="bsc-sub">Base64, a different spelling of the same bytes.</p>
          <div className="bsc-out"><p className="bsc-val" aria-label={`Encoded text: ${encoded || "empty"}`}>{encoded || "(empty)"}</p></div>
          <div className="bsc-undo">
            <button type="button" className="u-btn-quiet" onClick={() => setUndone("encoded")}>Undo it, with no key</button>
            <p className="bsc-result" role="status">
              {decoded ? <>Back to <b>{textOf(decoded) || "(empty)"}</b>. Nothing secret was needed, so anyone can do this.</> : ""}
            </p>
          </div>
        </section>

        <section className="bsc-card" aria-labelledby={`${uid}-h2`}>
          <h4 id={`${uid}-h2`}>Hashed</h4>
          <p className="bsc-sub">SHA-256, a fingerprint of 32 bytes, written in hex.</p>
          <div className="bsc-out"><p className="bsc-val" aria-label={`Hash: ${hash}`}>{hash}</p></div>
          <div className="bsc-undo">
            <div className="u-field">
              <label htmlFor={`${uid}-guess`}>There is no undo. Guess the message instead</label>
              <input id={`${uid}-guess`} value={guess} maxLength={30} spellCheck={false} autoComplete="off" onChange={(e) => setGuess(e.target.value)} />
            </div>
            <p className="bsc-result" role="status">
              {guessHash === hash ? <>Your guess has the same fingerprint, so it is the message (or a rare twin).</> : <>Your guess has a different fingerprint, starting <span className="bsc-mono">{guessHash.slice(0, 8)}</span>. You can only compare, never read the message back.</>}
            </p>
          </div>
        </section>

        <section className="bsc-card is-lock" aria-labelledby={`${uid}-h3`}>
          <h4 id={`${uid}-h3`}>Encrypted</h4>
          <p className="bsc-sub">AES-GCM, locked with a secret key.</p>
          <div className="bsc-key"><b>Key</b> <span className="bsc-mono" aria-label={`Demo key ${toHex(DEMO_KEY)}`}>{toHex(DEMO_KEY)}</span></div>
          <div className="bsc-out"><p className="bsc-val" aria-label={`Locked bytes: ${blob}`}>{blob}</p></div>
          <div className="bsc-undo">
            <div className="bsc-btns">
              <button type="button" className="u-btn-quiet" onClick={() => setUndone("wrong")}>Try a wrong key</button>
              <button type="button" className="u-btn-quiet" onClick={() => setUndone("right")}>Use the real key</button>
            </div>
            <p className="bsc-result" role="status">
              {undone === "wrong" && wrongTry === null && <>The check failed: <b>no message comes out</b>. Without the key the bytes stay locked.</>}
              {undone === "right" && opened && <>Unlocked to <b>{textOf(opened) || "(empty)"}</b>. Only the key holder can do this.</>}
            </p>
          </div>
        </section>
      </div>
      <p className="u-cap">
        The key is printed here only so you can try it. Real keys stay secret. The encrypted value starts with a fresh number (the nonce) and ends with a check value (the tag), both explained in level 2. This demo fixes the nonce so the same message always looks the same on this page. Real code picks a new one every time.
      </p>
    </figure>
  )
}
