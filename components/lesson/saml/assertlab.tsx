"use client"
// Level 1 lab: alice's assertion arrives at app.example.com. Change what happens to it and watch which check refuses it.
import { useMemo, useState } from "react"
import { ARRIVES, NOW, OTHER_SP, issue, newCtx, verify } from "@/lib/saml"
import { Checklist, DocView } from "./parts"
import "./saml.css"

const CASES = [
  { id: "as-is", label: "Deliver it as it is", doc: () => issue(), now: ARRIVES, twice: false },
  { id: "name", label: "Change the name to admin@example.com after it was signed", doc: () => issue().replace("NameID=alice@example.com", "NameID=admin@example.com"), now: ARRIVES, twice: false },
  { id: "wiki", label: "The company login made it for the wiki, and someone sends it to this app", doc: () => issue({ audience: OTHER_SP }), now: ARRIVES, twice: false },
  { id: "late", label: "Hold it for ten minutes, then deliver it", doc: () => issue(), now: NOW + 600, twice: false },
  { id: "twice", label: "Deliver it, then deliver an exact copy", doc: () => issue(), now: ARRIVES, twice: true },
]

export function AssertLab() {
  const [pick, setPick] = useState("as-is")
  const c = CASES.find((x) => x.id === pick)!
  const { doc, first, verdict } = useMemo(() => {
    const doc = c.doc()
    const ctx = newCtx({ now: c.now })
    const first = c.twice ? verify(doc, ctx) : null
    return { doc, first, verdict: verify(doc, ctx) }
  }, [c])
  return (
    <div className="sm-lab u-panel" role="group" aria-label="What happens to alice's assertion">
      <div className="sm-cols">
        <fieldset className="sm-radios">
          <legend>What happens to the assertion?</legend>
          {CASES.map((x) => <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={pick === x.id} onClick={() => setPick(x.id)}>{x.label}</button>)}
        </fieldset>
        <div className="sm-fig">
          <DocView text={doc} label="The response document" />
          {first ? <p className="sm-note">First copy: {first.accepted ? `accepted, alice signed in as ${first.nameId}` : first.reason}. Now the second copy:</p> : null}
          <Checklist verdict={verdict} label="The app's checks" />
          <p className="u-verdict" role="status">{verdict.accepted ? `Accepted: the app signs in ${verdict.nameId}.` : `Refused. ${verdict.reason}.`}</p>
        </div>
      </div>
    </div>
  )
}
