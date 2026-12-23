"use client"
// Level 1 figure: build alice's key one piece at a time and see which pieces the server keeps. Every value comes from lib/apikey.ts.
import { useId, useState } from "react"
import { KeyStore, makeKey, type Env } from "@/lib/apikey"
import { DEMO, DEMO_ID, KeyParts, partsOf, short } from "./parts"
import "./ak.css"

const WHY = [
  "The service name. A person who finds the key in a file knows at once whose it is, and so can a program that looks for leaked keys.",
  "live or test. A key made for testing cannot be used on real data, and the other way round.",
  "A short public id (4 random bytes). The server looks the key up by this, so it never has to search by the secret.",
  "The secret: 20 random bytes, which is 160 bits. Everything the key proves comes from this part.",
  "A checksum of all the parts before it. It is not secret. It lets anyone spot a typo or a copy cut short without asking a database.",
]

export function KeyBuilder() {
  const uid = useId()
  const [n, setN] = useState(0)
  const [env, setEnv] = useState<Env>("live")
  const [typo, setTypo] = useState(false)
  const parts = partsOf(env)
  const key = makeKey(env, DEMO.id, DEMO.secret)
  const store = new KeyStore()
  store.issue("billing-report", env, DEMO.id, DEMO.secret, ["invoices:read"], 0)
  const row = store.rows.get(DEMO_ID)!
  const sent = typo ? key.slice(0, 20) + (key[20] === "0" ? "1" : "0") + key.slice(21) : key
  const before = store.lookups
  const verdict = store.verify(sent, 1)
  const asked = store.lookups - before
  const done = n === parts.length
  const reset = () => { setN(0); setTypo(false) }
  return (
    <section className="ak-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Build a key piece by piece</p>
      <fieldset className="ak-opts">
        <legend>Which environment is the key for?</legend>
        {(["live", "test"] as Env[]).map((e) => (
          <label key={e} className="u-toggle"><input type="radio" name={`${uid}-env`} checked={env === e} onChange={() => { setEnv(e); setTypo(false) }} /> {e}</label>
        ))}
      </fieldset>
      <div className="ak-btns">
        <button type="button" className="u-btn" disabled={done} onClick={() => setN(n + 1)}>{done ? "The key is finished" : `Add the ${parts[n].name}`}</button>
        <button type="button" className="u-btn-quiet" onClick={reset}>Start again</button>
      </div>
      {n === 0 ? <p className="ak-note" role="status">Nothing yet. Press the button to add the first piece.</p> : (
        <div role="status">
          <KeyParts parts={parts} upto={n} fresh={n - 1} />
          <p className="ak-note"><b>{parts[n - 1].name}:</b> {WHY[n - 1]}</p>
        </div>
      )}
      {done && (
        <>
          <div className="ak-two">
            <div className="ak-box ak-box--key">
              <b>Alice&apos;s script keeps the whole key</b>
              <span className="mono">{key}</span>
            </div>
            <div className="ak-box">
              <b>The server keeps only this row</b>
              <span className="mono">id {row.id}</span>
              <span className="mono">hash {short(row.hash, 16)} (of the secret part)</span>
              <span className="mono">environment {row.env}, scopes {row.scopes.join(", ")}</span>
              <span className="ak-note">The secret itself is not in the row. If the table leaks, it holds no key anyone can send.</span>
            </div>
          </div>
          <div className="ak-btns">
            <button type="button" className="u-btn-quiet" aria-pressed={typo} onClick={() => setTypo(!typo)}>{typo ? "Send the key unchanged" : "Change one character, then send it"}</button>
          </div>
          <p className="u-verdict" role="status">
            {verdict.ok ? "Accepted: the checksum fits and the hash of the secret matches the row." : `Refused: ${verdict.why === "checksum" ? "the checksum no longer fits the rest of the key, so the server said no without looking at its table" : verdict.why}.`} The table was asked {asked} {asked === 1 ? "time" : "times"}.
          </p>
        </>
      )}
    </section>
  )
}
