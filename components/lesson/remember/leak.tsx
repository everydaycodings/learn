"use client"
// A copy of the whole table: what can the thief do with it? Verdicts come from leak() in lib/remember.ts.
import { useId, useState } from "react"
import { NAME, USER, leak } from "@/lib/remember"
import "./rm.css"

const L = leak()
export function LeakLab() {
  const uid = useId()
  const [hashed, setHashed] = useState(true)
  const [tried, setTried] = useState(false)
  const works = hashed ? L.hashedWorks : L.plainWorks
  const pick = (h: boolean) => { setHashed(h); setTried(false) }
  return (
    <section className="rm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A leaked database table</p>
      <fieldset className="rm-opts">
        <legend>What the server stores in the validator column</legend>
        <label className="u-toggle"><input type="radio" name={`${uid}-d`} checked={hashed} onChange={() => pick(true)} /> The SHA-256 hash of the validator</label>
        <label className="u-toggle"><input type="radio" name={`${uid}-d`} checked={!hashed} onChange={() => pick(false)} /> The validator itself</label>
      </fieldset>
      <p className="rm-box"><b>What the thief read in the table (selector, user, validator column)</b><span className="mono">{L.selector}  {USER}  {hashed ? L.hash : "(alice's real validator, 64 characters)"}</span></p>
      <div className="rm-btns">
        <button type="button" className="u-btn" onClick={() => setTried(true)}>Send {NAME}=selector:column value</button>
      </div>
      {tried && (
        <p className="u-verdict" role="status">
          {works
            ? "Accepted: the thief is logged in as alice, with no password and no copy of her laptop."
            : `Refused (${L.hashedWhy}): the server hashes what it is sent, and the hash of a hash is not alice's hash. Hashing cannot be run backwards to find the validator. The attempt also deletes alice's row, so she has to log in again: a nuisance, not a break-in.`}
        </p>
      )}
      {!tried && <p className="u-cap">Press the button to see what the thief gets.</p>}
    </section>
  )
}
