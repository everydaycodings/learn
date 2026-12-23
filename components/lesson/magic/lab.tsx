"use client"
// Level 4 lab: five ways a link is opened, with two switches (is the link tied to the browser that asked, does a GET sign in). Verdicts come from LinkStore in lib/magic.ts.
import { useId, useState } from "react"
import { ALICE, LinkStore, MALLORY, type Verdict } from "@/lib/magic"
import { T1 } from "./parts"
import "./ml.css"

type Id = "same" | "phone" | "scanner" | "csrf" | "mailbox"
const SCENES: { id: Id; label: string }[] = [
  { id: "same", label: "Alice asks on her laptop and opens the link on her laptop" },
  { id: "phone", label: "Alice asks on her laptop and opens the mail on her phone" },
  { id: "scanner", label: "A mail scanner fetches the link before Alice does" },
  { id: "csrf", label: "Mallory asks for a link to her own account and sends it to Alice, who opens it" },
  { id: "mailbox", label: "Someone else reads Alice's mailbox five minutes later and opens the link on their computer" },
]
const say = (v: Verdict) => (v.ok ? `signed in as ${v.user}` : v.why === "used" ? "refused: already used" : v.why === "device" ? "refused: this is not the browser that asked" : `refused: ${v.why}`)

function run(id: Id, bind: boolean, getSigns: boolean): { log: string[]; verdict: string } {
  const s = new LinkStore(bind)
  const log: string[] = []
  if (id === "csrf") {
    s.request(MALLORY, "mallory-laptop", T1, 0)
    log.push("Mallory asks for a link to mallory@example.net from her laptop.")
    const v = s.confirm(T1, "alice-laptop", 60)
    log.push(`Alice opens it on her laptop: ${say(v)}.`)
    return { log, verdict: v.ok ? "Alice's browser is now signed in as Mallory's account. Anything Alice saves from here, such as a card or a note, goes into Mallory's account." : "Alice's browser has the wrong cookie, so the link is refused and nothing is signed in." }
  }
  s.request(ALICE, "alice-laptop", T1, 0)
  log.push("Alice asks for a link from her laptop.")
  if (id === "scanner") {
    if (getSigns) { const g = s.getSignsIn(T1, "scanner", 1); log.push(`The scanner opens the link with GET: ${say(g)}.`) }
    else log.push(`The scanner opens the link with GET: ${s.preview(T1)}, link still unused.`)
    const v = s.confirm(T1, "alice-laptop", 30)
    log.push(`Alice presses the button on her laptop: ${say(v)}.`)
    return { log, verdict: v.ok ? "Alice gets in." : "The scanner used the link up before Alice saw it, so Alice sees an error for a link that was never wrong." }
  }
  const dev = id === "same" ? "alice-laptop" : id === "phone" ? "alice-phone" : "other-computer"
  const when = id === "mailbox" ? 300 : 30
  const v = s.confirm(T1, dev, when)
  log.push(`The link is opened from ${id === "same" ? "the laptop" : id === "phone" ? "her phone" : "another computer"} at ${when} s: ${say(v)}.`)
  const verdict = id === "same" ? (v.ok ? "Alice gets in." : "Alice is refused.") : id === "phone" ? (v.ok ? "Alice gets in on her phone, but so would anyone who holds the link." : "Alice is refused on her phone, and the link is still unused. She must go back to the laptop, or ask for a code she can type there. This is the cost of tying the link to a browser.") : (v.ok ? "The reader of the mailbox is signed in as Alice. The link was single-use and still fresh, so nothing stopped them." : "The reader of the mailbox is refused: the link only works in the laptop that asked.")
  return { log, verdict }
}

export function LinkLab() {
  const uid = useId()
  const [id, setId] = useState<Id>("scanner")
  const [bind, setBind] = useState(false)
  const [getSigns, setGetSigns] = useState(true)
  const r = run(id, bind, getSigns)
  return (
    <section className="ml-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Who can use a link</p>
      <fieldset className="ml-opts">
        <legend>What happens to the link?</legend>
        {SCENES.map((c) => (
          <label key={c.id} className="u-toggle"><input type="radio" name={`${uid}-s`} checked={id === c.id} onChange={() => setId(c.id)} /> {c.label}</label>
        ))}
      </fieldset>
      <label className="u-toggle"><input type="checkbox" checked={bind} onChange={(e) => setBind(e.target.checked)} /> The link works only in the browser that asked for it (a cookie set at request time)</label>
      <label className="u-toggle"><input type="checkbox" checked={getSigns} onChange={(e) => setGetSigns(e.target.checked)} /> Opening the link (a GET) signs in at once, with no button</label>
      <ol className="ml-log" aria-label="What happened, in order">
        {r.log.map((l) => <li key={l}>{l}</li>)}
      </ol>
      <p className="u-verdict" role="status">{r.verdict}</p>
    </section>
  )
}
