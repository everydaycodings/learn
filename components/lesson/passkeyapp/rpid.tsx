"use client"
// Level 1 figure: pick the RP ID the passkey was made with and see which pages may use it. Every row comes from rpIdAllows in lib/passkeyapp.ts.
import { useId, useState } from "react"
import { rpIdAllows } from "@/lib/passkeyapp"
import "./px.css"

const CHOICES = ["example.com", "login.example.com", "com"]
const PAGES = ["login.example.com", "app.example.com", "example.com", "blog.example.com", "notexample.com", "login.example.com.evil.test"]

export function RpIdFigure() {
  const uid = useId()
  const [rp, setRp] = useState(CHOICES[0])
  const ok = PAGES.filter((h) => rpIdAllows(rp, h)).length
  return (
    <section className="px-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Which pages may use a passkey, for each RP ID</p>
      <fieldset className="px-opts">
        <legend>The RP ID of Alice&apos;s passkey</legend>
        {CHOICES.map((c) => (
          <label key={c} className="u-toggle"><input type="radio" name={`${uid}-rp`} checked={rp === c} onChange={() => setRp(c)} /> <span className="mono">{c}</span></label>
        ))}
      </fieldset>
      <p className="u-verdict" role="status">
        {rpIdAllows(rp, rp) ? `With RP ID ${rp}, ${ok} of ${PAGES.length} pages below may use the passkey.` : `The browser refuses ${rp} as an RP ID: it is a public suffix, a name anyone can register under. No page may use it.`}
      </p>
      <div className="px-scroll">
        <table className="px-tbl">
          <caption>Pages and the passkey</caption>
          <thead><tr><th scope="col">Page host</th><th scope="col">May use it?</th></tr></thead>
          <tbody>
            {PAGES.map((h) => (
              <tr key={h}><th scope="row" className="mono">{h}</th><td>{rpIdAllows(rp, h) ? "yes" : "no"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
