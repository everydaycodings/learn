"use client"
// Level 1: the encrypted film, and three ways to try to open it.
import { useId, useState } from "react"
import { CONTENT_KEY, FILM_CT, KEY_ID, decryptFilm, fromHex, printable } from "@/lib/drmintro"
import "./drmintro.css"

const WRONG = CONTENT_KEY.slice(0, -1) + "0" // one hex digit different
const CHOICES = [
  { id: "none", label: "No key", key: null as string | null },
  { id: "wrong", label: `A key with one digit wrong (ends …${WRONG.slice(-4)})`, key: WRONG },
  { id: "right", label: `The content key (ends …${CONTENT_KEY.slice(-4)})`, key: CONTENT_KEY },
]

export function OpenFile() {
  const uid = useId()
  const [pick, setPick] = useState("none")
  const c = CHOICES.find((x) => x.id === pick)!
  const shown = c.key ? printable(decryptFilm(FILM_CT, c.key)) : printable(fromHex(FILM_CT))
  const works = c.key === CONTENT_KEY
  return (
    <section className="u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Try to open the encrypted film</p>
      <ul className="di-rows">
        <li><span className="di-l">Key ID, a label</span><span className="mono">{KEY_ID}</span></li>
        <li><span className="di-l">Locked bytes</span><span className="mono">{FILM_CT}</span></li>
      </ul>
      <fieldset className="di-opts" style={{ marginTop: "1rem" }}>
        <legend>Open it with</legend>
        {CHOICES.map((x) => (
          <label key={x.id} className="u-toggle"><input type="radio" name={`${uid}-k`} checked={pick === x.id} onChange={() => setPick(x.id)} /> {x.label}</label>
        ))}
      </fieldset>
      <p className="di-out" role="status">
        <b>{works ? "The player shows: " : "The player gets: "}</b>
        <span className="mono">{shown}</span>
        <br />
        <span className="u-cap">
          {c.key === null && "Without a key the film is just locked bytes. The dots stand for bytes that are not letters."}
          {c.id === "wrong" && "A key one digit away gives noise, not a nearly right picture. Nothing tells the player the key was wrong, except that the result is rubbish."}
          {works && "The right key gives the film back, byte for byte."}
        </span>
      </p>
    </section>
  )
}
