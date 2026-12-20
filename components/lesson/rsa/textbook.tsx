"use client"
// Why plain ("textbook") RSA is unsafe, with real numbers: three small experiments.
import { useId, useMemo, useState } from "react"
import { EXAMPLE, clean, cubeRootAttack, encryptWord, makeKeys, modPow } from "@/lib/rsa"
import { Cells, lettersOf } from "./parts"
import "./rs.css"

const K = makeKeys(EXAMPLE.p, EXAMPLE.q)!
type Tab = "same" | "root" | "mul"
const TABS: { id: Tab; label: string }[] = [
  { id: "same", label: "Same letter, same lock" },
  { id: "root", label: "Small message, cube root" },
  { id: "mul", label: "Multiply two locks" },
]

export function Textbook() {
  const uid = useId()
  const [tab, setTab] = useState<Tab>("same")
  const [word, setWord] = useState("BANANA")
  const [msg, setMsg] = useState("hello")
  const [a, setA] = useState(2)
  const [b, setB] = useState(3)

  const w = clean(word).slice(0, 10)
  const cipher = encryptWord(w, K.n, K.e)
  const same = cipher.map((c) => cipher.indexOf(c) !== cipher.lastIndexOf(c))
  const atk = useMemo(() => cubeRootAttack(msg.slice(0, 12)), [msg])
  const ea = modPow(a, K.e, K.n), eb = modPow(b, K.e, K.n)
  const prod = (ea * eb) % K.n

  return (
    <section className="rs-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Three ways textbook RSA fails</p>
      <fieldset className="rs-seg">
        <legend>Experiment</legend>
        {TABS.map((t) => <button key={t.id} type="button" className="u-btn-quiet" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </fieldset>

      {tab === "same" && (
        <>
          <div className="u-field rs-word"><label htmlFor={`${uid}-w`}>Word</label><input id={`${uid}-w`} value={word} maxLength={10} spellCheck={false} autoComplete="off" onChange={(e) => setWord(e.target.value)} /></div>
          <Cells label="Letters" values={lettersOf(w)} />
          <Cells label={`Locked, n = ${K.n}, e = ${K.e}`} values={cipher} tone="lock" same={same} />
          <p className="u-verdict" role="status" aria-live="polite">{same.some(Boolean) ? "Equal letters give equal locks (double underline). Anyone who counts them can run letter-frequency analysis, as on a simple substitution cipher." : "No letter repeats here. Try BANANA: the three A's lock to the same number."}</p>
        </>
      )}

      {tab === "root" && (
        <>
          <div className="u-field rs-word"><label htmlFor={`${uid}-m`}>Short message (text)</label><input id={`${uid}-m`} value={msg} maxLength={12} spellCheck={false} autoComplete="off" onChange={(e) => setMsg(e.target.value)} /></div>
          <ul className="rs-lines">
            <li><b>n, about 127 bits (public)</b><span className="rs-big num">{String(atk.n)}</span></li>
            <li><b>The message as one number m, with e = 3</b><span className="rs-big num">{String(atk.m)}</span></li>
            <li><b>Locked: c = m³ mod n</b><span className="rs-big num">{String(atk.c)}</span></li>
          </ul>
          <p className="u-verdict" role="status" aria-live="polite">
            {atk.wrapped ? "This message is long enough that m³ passes n and wraps around, so the shortcut fails. Shorten it." : atk.recovered ? `m³ is smaller than n, so the clock never wrapped. The ordinary cube root of c is m, and it reads: ${atk.recovered}. No key was used.` : "Nothing to show."}
          </p>
        </>
      )}

      {tab === "mul" && (
        <>
          <div className="rs-ctl">
            {([["a", a, setA], ["b", b, setB]] as const).map(([name, v, set]) => (
              <div className="u-field" key={name}><label htmlFor={`${uid}-${name}`}>Secret number {name}: {v}</label><input id={`${uid}-${name}`} className="u-range" type="range" min={1} max={26} value={v} onChange={(e) => set(+e.target.value)} /></div>
            ))}
          </div>
          <p className="rs-eq">Lock of {a} is {ea}. Lock of {b} is {eb}.</p>
          <p className="rs-eq">Multiply the two locks, mod {K.n}: {ea} × {eb} mod {K.n} = <b>{prod}</b>.</p>
          <p className="rs-eq">Lock of {a} × {b} = {a * b} (mod {K.n}, so {(a * b) % K.n}) is <b>{modPow((a * b) % K.n, K.e, K.n)}</b>.</p>
          <p className="u-verdict" role="status" aria-live="polite">{prod === modPow((a * b) % K.n, K.e, K.n) ? "The two are equal. Someone who never saw the key made a valid lock of the product." : "Not equal."}</p>
        </>
      )}
    </section>
  )
}
