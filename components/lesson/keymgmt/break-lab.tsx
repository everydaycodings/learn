"use client"
// Break-it lab: rotate the main key on a writer fleet and a reader fleet, in any order, and see which files stop opening.
import { useState } from "react"
import { ArrowCounterClockwise, CheckCircle, Lock } from "@phosphor-icons/react"
import { LAB_TEXT, ids, labDo, labReport, labStart, type Lab, type Op } from "@/lib/keymgmt"
import "./km.css"

const OPS = Object.keys(LAB_TEXT) as Op[]
const SAFE: Op[] = ["addReaders", "addWriters", "primary", "upload", "rewrap", "retireReaders", "retireWriters"]
const PRESETS: [string, Op[]][] = [
  ["Run the safe order", SAFE],
  ["Run: make v2 primary before the readers have it", ["addWriters", "primary", "upload"]],
  ["Run: remove v1 before rewrapping", ["addReaders", "addWriters", "primary", "retireReaders", "retireWriters"]],
]

export function RotateLab() {
  const [lab, setLab] = useState<Lab>(labStart)
  const rep = labReport(lab)
  const bad = rep.filter((r) => !r.opens)
  const reasons = [...new Set(bad.map((b) => b.why))]
  return (
    <div className="km-lab u-panel" role="group" aria-label="Rotate in any order and watch the readers">
      <fieldset className="km-ctl">
        <legend>Do one step at a time, in any order</legend>
        <div className="km-opts">
          {OPS.map((op) => <button key={op} type="button" className="u-btn-quiet" onClick={() => setLab((l) => labDo(l, op))}>{LAB_TEXT[op]}</button>)}
        </div>
      </fieldset>
      <fieldset className="km-ctl">
        <legend>Or run a whole order from the start</legend>
        <div className="km-opts">
          {PRESETS.map(([name, ops]) => <button key={name} type="button" className="u-btn-quiet" onClick={() => setLab(ops.reduce(labDo, labStart()))}>{name}</button>)}
          <button type="button" className="u-link" onClick={() => setLab(labStart())}><ArrowCounterClockwise size={14} aria-hidden /> Start again</button>
        </div>
      </fieldset>
      <div className="km-cols">
        <div className="km-col">
          <h3>The two fleets</h3>
          <ul className="km-list" aria-label="Main key versions on each fleet">
            <li><b>Writers (they make new files)</b><span>hold versions [{ids(lab.writers).join(", ")}], primary {lab.writers.primary}</span></li>
            <li><b>Readers (they open files)</b><span>hold versions [{ids(lab.readers).join(", ")}]</span></li>
          </ul>
          <h3>What you did</h3>
          {lab.log.length ? <ol className="km-log">{lab.log.map((l, i) => <li key={i}>{l}</li>)}</ol> : <p className="km-note">Nothing yet.</p>}
        </div>
        <div className="km-col">
          <h3>Can the readers open the files?</h3>
          <ul className="km-list" aria-label="Stored files">
            {rep.map((r) => (
              <li key={r.name} className={r.opens ? "is-open" : "is-shut"}>
                <b>{r.name}: record names version {r.keyId}</b>
                <span className="km-state">{r.opens ? <CheckCircle size={16} weight="fill" aria-hidden /> : <Lock size={16} weight="fill" aria-hidden />}{r.opens ? "Opens" : `Cannot open: ${r.why}`}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="u-verdict" role="status">
        {bad.length === 0 ? `All ${rep.length} files open.` : `${bad.length} of ${rep.length} files cannot be opened: ${reasons.join("; ")}. The data is not lost while the key exists, but nobody can read it until the missing version is back.`}
      </p>
    </div>
  )
}
