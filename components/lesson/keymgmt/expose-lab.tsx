"use client"
// Level 1 lab: where the main key and the data keys are kept, what a thief robs, and which files really open.
import { useId, useState } from "react"
import { CheckCircle, Lock } from "@phosphor-icons/react"
import { CUSTOMERS, demoStore, exposure, parseRecord, type Customer, type Robbed } from "@/lib/keymgmt"
import { KmRun } from "./run"
import "./km.css"

const NAME: Record<Customer, string> = { ana: "Ana", ben: "Ben", cy: "Cy" }
const STORE = demoStore()

function Pick<T extends string | boolean>({ legend, value, onChange, options, disabled }: { legend: string; value: T; onChange: (v: T) => void; options: [T, string][]; disabled?: boolean }) {
  return (
    <fieldset className="km-ctl">
      <legend>{legend}</legend>
      <div className="km-opts">
        {options.map(([v, label]) => (
          <button key={String(v)} type="button" className="u-btn-quiet" aria-pressed={value === v} disabled={disabled} onClick={() => onChange(v)}>{label}</button>
        ))}
      </div>
    </fieldset>
  )
}

export function ExposeLab() {
  const uid = useId()
  const [wrapped, setWrapped] = useState(true)
  const [mainOnDisk, setMainOnDisk] = useState(false)
  const [robbed, setRobbed] = useState<Robbed>("disk")
  const rows = exposure({ wrapped, mainOnDisk: wrapped && mainOnDisk }, robbed)
  const n = rows.filter((r) => r.readable).length
  const gotDisk = robbed !== "safe"
  const holds = [
    gotDisk && `the locked files and ${wrapped ? "the wrapped data keys" : "the data keys, in plain"}`,
    wrapped && (mainOnDisk ? gotDisk : robbed !== "disk") && "the main key",
  ].filter(Boolean) as string[]
  const verdict = !gotDisk
    ? wrapped ? "The safe holds only the main key. A key without the files opens nothing, because there is nothing to read." : "The safe holds nothing of ours. The data keys are not kept there."
    : n === 3
      ? wrapped ? "The thief has the files, the wrapped keys and the main key, so every file opens. The wrapping did nothing, because its key was beside it." : "The data keys sit in plain beside the files, so every file opens."
      : "The thief has the files and the wrapped keys but not the main key, so every file stays locked."

  return (
    <div className="km-lab u-panel" role="group" aria-label="What one robbery exposes">
      <Pick legend="The data keys are" value={wrapped} onChange={setWrapped} options={[[true, "Wrapped by a main key"], [false, "Stored in plain beside each file"]]} />
      <Pick legend={wrapped ? "The main key is kept" : "The main key is kept (not used here, nothing is wrapped)"} value={mainOnDisk} onChange={setMainOnDisk} disabled={!wrapped} options={[[false, "In a safe place (a key vault)"], [true, "On the same disk as the files"]]} />
      <Pick legend="The thief robs" value={robbed} onChange={setRobbed} options={[["disk", "The disk"], ["safe", "The safe place"], ["both", "Both"]]} />
      <div className="km-col">
        <h3 id={`${uid}-h`}>{holds.length ? `The thief holds ${holds.join(" and ")}` : "The thief holds nothing of ours"}</h3>
        <ul className="km-list" aria-labelledby={`${uid}-h`}>
          {rows.map((r) => (
            <li key={r.owner} className={r.readable ? "is-open" : "is-shut"}>
              <b>{NAME[r.owner]}</b>
              <span className="km-state">
                {r.readable ? <CheckCircle size={16} weight="fill" aria-hidden /> : <Lock size={16} weight="fill" aria-hidden />}
                {r.readable ? `Opens: "${r.text}"` : gotDisk ? "Stays locked" : "Nothing to read"}
              </span>
              {gotDisk && <KmRun bytes={parseRecord(STORE[r.owner])!.ct} tone="lock" label={`${NAME[r.owner]}'s locked file as the thief copied it`} limit={8} />}
            </li>
          ))}
        </ul>
      </div>
      <p className="u-verdict" role="status">{n} of {CUSTOMERS.length} files can be read. {verdict}</p>
    </div>
  )
}
