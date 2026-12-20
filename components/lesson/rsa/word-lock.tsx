"use client"
// Level 1 figure: lock a word with the public key, then try to unlock it with each key.
import { useId, useState } from "react"
import { EXAMPLE, clean, encryptWord, makeKeys, modPow } from "@/lib/rsa"
import { Cells, Pill, asLetter, lettersOf, numbersOf } from "./parts"
import "./rs.css"

const K = makeKeys(EXAMPLE.p, EXAMPLE.q)!

export function WordLock() {
  const uid = useId()
  const [text, setText] = useState(EXAMPLE.word)
  const [tried, setTried] = useState<"public" | "private" | null>(null)
  const word = clean(text).slice(0, 8)
  const cipher = encryptWord(word, K.n, K.e)
  const key = tried === "public" ? K.e : K.d
  const out = tried ? cipher.map((c) => modPow(c, key, K.n)) : []
  const back = out.map(asLetter).join("")
  const ok = tried !== null && back === word

  return (
    <figure className="rs-fig u-panel" aria-label="Lock a word with the public key and try to unlock it">
      <div className="rs-ctl">
        <div className="u-field rs-word">
          <label htmlFor={`${uid}-w`}>Your word (letters, up to 8)</label>
          <input id={`${uid}-w`} value={text} maxLength={8} spellCheck={false} autoComplete="off" onChange={(e) => { setText(e.target.value); setTried(null) }} />
        </div>
        <div className="rs-pills">
          <Pill kind="public">Public key: n = {K.n}, e = {K.e}</Pill>
          <Pill kind="private">Private key: d = {K.d}</Pill>
        </div>
      </div>
      {word ? (
        <>
          <Cells label="Letters" values={lettersOf(word)} />
          <Cells label="As numbers" values={numbersOf(word)} />
          <Cells label="Locked (public key)" values={cipher} tone="lock" />
          <div className="rs-seg" role="group" aria-label="Try to unlock with">
            <button type="button" className="u-btn-quiet" aria-pressed={tried === "public"} onClick={() => setTried("public")}>Unlock with the public key</button>
            <button type="button" className="u-btn-quiet" aria-pressed={tried === "private"} onClick={() => setTried("private")}>Unlock with the private key</button>
          </div>
          {tried && <Cells label={`Unlocked with ${tried === "public" ? "e" : "d"} = ${key}`} values={out.map((n) => `${n} ${asLetter(n)}`)} tone={ok ? "data" : "lock"} same={out.map((n, i) => n === numbersOf(word)[i])} />}
        </>
      ) : (
        <p className="rs-hint">Type at least one letter.</p>
      )}
      <p className="u-verdict" role="status" aria-live="polite">
        {!word ? "" : tried === null ? "Anyone can lock with the public key. Now try to unlock." : ok ? `The private key brought back ${back}.` : `The public key gives ${back}, which is not ${word}. Locking with it twice does not undo it.`}
      </p>
    </figure>
  )
}
