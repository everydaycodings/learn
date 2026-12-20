"use client"
// Level 2 step figure: rotate the main key in five steps and see, from real calls, which files open and when v1 may go.
import { useState } from "react"
import { CheckCircle, Lock } from "@phosphor-icons/react"
import { CUSTOMERS, KEK_V2, RING_V1, addKey, asText, canRetire, contextOf, demoStore, ids, keyIdOf, nonceFor, open, retire, rewrap, setPrimary, type Customer } from "@/lib/keymgmt"
import "./km.css"

const NAME: Record<Customer, string> = { ana: "Ana", ben: "Ben", cy: "Cy" }
const STEPS = ["Start", "Add v2", "Make v2 primary", "Rewrap the files", "Retire v1"]
const TEXT = [
  "Only version 1 exists. Every file is wrapped under it.",
  "Version 2 is added to the ring. It is not the primary, so new files still use version 1. Nothing else changes, and every reader must have version 2 before the next step.",
  "Version 2 becomes the primary: new files are wrapped under it. Version 1 stays, for opening old files. It is now decrypt only.",
  "Each old record gets its data key unwrapped with version 1 and wrapped again under version 2. The locked files are not read or written.",
  "Version 1 may be removed only when no record names it. The button asks the check from the exercises.",
]
const FULL = setPrimary(addKey(RING_V1, 2, KEK_V2), 2)

export function RotateFigure() {
  const [stage, setStage] = useState(0)
  const [done, setDone] = useState(0)
  const [gone, setGone] = useState(false)
  const [msg, setMsg] = useState("")

  const go = (s: number) => { setStage(s); if (s < 3) setDone(0); if (s < 4) { setGone(false); setMsg("") } }
  const base = demoStore()
  const rewrapped = (c: Customer, i: number) => rewrap(FULL, base[c], contextOf(c), nonceFor("wrap", 11 + i)) as number[]
  const store = Object.fromEntries(CUSTOMERS.map((c, i) => [c, stage >= 3 && i < done ? rewrapped(c, i) : base[c]])) as Record<Customer, number[]>
  let ring = stage >= 1 ? addKey(RING_V1, 2, KEK_V2) : RING_V1
  if (stage >= 2) ring = setPrimary(ring, 2)
  if (gone) ring = retire(ring, 1, [])
  const used = CUSTOMERS.map((c) => keyIdOf(store[c]))
  const role = (id: number) => (id === ring.primary ? "primary: new files are wrapped under it" : stage === 1 && id === 2 ? "added, not primary yet" : "decrypt only: opens old files")
  const tryRetire = () => {
    if (canRetire(ring, 1, used)) { setGone(true); setMsg("Retired. Version 1 is gone from the ring and every file still opens.") }
    else setMsg(`Refused: ${used.filter((u) => u === 1).length} of 3 records still name version 1, so removing it would lock those files.`)
  }

  return (
    <div className="km-lab u-panel" role="group" aria-label="Rotate the main key, step by step">
      <ol className="km-steps">
        {STEPS.map((s, i) => (
          <li key={s}><button type="button" className="u-btn-quiet" aria-current={stage === i ? "step" : undefined} onClick={() => go(i)}>{i + 1}. {s}</button></li>
        ))}
      </ol>
      <p className="u-why" role="status">{TEXT[stage]}</p>
      <div className="km-cols">
        <div className="km-col">
          <h3>The ring</h3>
          <ul className="km-list" aria-label="Main key versions in the ring">
            {ids(ring).map((id) => <li key={id}><b>Version {id}</b><span>{role(id)}</span></li>)}
          </ul>
          {stage === 3 && <button type="button" className="u-btn" disabled={done >= 3} onClick={() => setDone(done + 1)}>Rewrap one file ({done} of 3 done)</button>}
          {stage === 4 && <button type="button" className="u-btn" disabled={gone} onClick={tryRetire}>Try to retire version 1</button>}
          {stage === 4 && msg && <p className="u-verdict" role="status">{msg}</p>}
        </div>
        <div className="km-col">
          <h3>The files</h3>
          <ul className="km-list" aria-label="Stored files">
            {CUSTOMERS.map((c) => {
              const o = open(ring, store[c], contextOf(c))
              return (
                <li key={c} className={o.ok ? "is-open" : "is-shut"}>
                  <b>{NAME[c]}: record names version {keyIdOf(store[c])}</b>
                  <span className="km-state">{o.ok ? <CheckCircle size={16} weight="fill" aria-hidden /> : <Lock size={16} weight="fill" aria-hidden />}{o.ok ? `Opens: "${asText(o.plaintext)}"` : `Cannot open: ${o.why}`}</span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}
