"use client"
// The signature figure: pick two primes and watch n, phi, e, d and the locked word change.
import { useId, useMemo, useState } from "react"
import { EXAMPLE, clean, decryptWord, encryptWord, fixedLetters, makeKeys, primesBelow, problem } from "@/lib/rsa"
import { Cells, Pill, lettersOf } from "./parts"
import "./rs.css"

const PRIMES = primesBelow(60)

export function KeyMaker() {
  const uid = useId()
  const [p, setP] = useState(EXAMPLE.p)
  const [q, setQ] = useState(EXAMPLE.q)
  const [text, setText] = useState(EXAMPLE.word)
  const word = clean(text).slice(0, 8)
  const bad = problem(p, q)
  const r = useMemo(() => {
    const k = makeKeys(p, q)
    if (!k || !word) return null
    const cipher = encryptWord(word, k.n, k.e)
    return { k, cipher, back: decryptWord(cipher, k.n, k.d), fixed: fixedLetters(k.n, k.e) }
  }, [p, q, word])

  const pick = (id: string, label: string, v: number, set: (n: number) => void) => (
    <div className="u-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={v} onChange={(e) => set(+e.target.value)}>{PRIMES.map((x) => <option key={x} value={x}>{x}</option>)}</select>
    </div>
  )

  return (
    <figure className="rs-fig u-panel" aria-label="Make an RSA key from two primes and lock a word">
      <div className="rs-ctl">
        {pick(`${uid}-p`, "First prime p", p, setP)}
        {pick(`${uid}-q`, "Second prime q", q, setQ)}
        <div className="u-field rs-word">
          <label htmlFor={`${uid}-w`}>Word</label>
          <input id={`${uid}-w`} value={text} maxLength={8} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} />
        </div>
      </div>
      {bad ? (
        <p className="u-err" role="alert">{bad}</p>
      ) : r ? (
        <>
          <div className="u-stats rs-stats" role="group" aria-label="The keys">
            <p><b className="num">{r.k.n}</b><span>n = p × q</span></p>
            <p><b className="num">{r.k.phi}</b><span>phi = (p − 1)(q − 1)</span></p>
            <p><b className="num">{r.k.e}</b><span>e, the public exponent</span></p>
            <p><b className="num">{r.k.d}</b><span>d, the private exponent</span></p>
          </div>
          <div className="rs-pills">
            <Pill kind="public">Public key: n = {r.k.n}, e = {r.k.e}</Pill>
            <Pill kind="private">Private key: n = {r.k.n}, d = {r.k.d}</Pill>
          </div>
          <Cells label="Letters" values={lettersOf(word)} />
          <Cells label="Locked" values={r.cipher} tone="lock" />
          <Cells label="Unlocked with d" values={lettersOf(r.back)} />
          <p className="u-verdict" role="status" aria-live="polite">
            {r.back === word ? `Unlocked: ${r.back}. ` : "Something went wrong. "}
            {r.fixed.length ? `Letters that lock to themselves with this key: ${r.fixed.join(", ")}.` : "No letter locks to itself with this key."}
          </p>
        </>
      ) : (
        <p className="rs-hint">Type at least one letter.</p>
      )}
    </figure>
  )
}
