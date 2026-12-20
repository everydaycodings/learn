"use client"
// Two files, one main key: each file's salt gives it its own key. Give both the same salt and the keys are equal.
import { useId, useState } from "react"
import { FILE_SALTS, MAIN_KEY, fileKey, toHex } from "@/lib/kdf"
import { KdRun } from "./run"
import "./kd.css"

const A = fileKey(MAIN_KEY, FILE_SALTS.a)
const B = fileKey(MAIN_KEY, FILE_SALTS.b)

export function FileKeys() {
  const uid = useId()
  const [same, setSame] = useState(false)
  const keyB = same ? A : B
  const saltB = same ? FILE_SALTS.a : FILE_SALTS.b
  const equal = toHex(A) === toHex(keyB)
  return (
    <section className="kd-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>One main key, a fresh key for each file</p>
      <div className="kd-row"><span>Main key (32 bytes, never changes)</span><KdRun bytes={MAIN_KEY} tone="key" label="Main key" limit={16} /></div>
      <div className="kd-cols">
        <div className="kd-col">
          <h3>File A</h3>
          <div className="kd-row"><span>Salt stored beside the file</span><KdRun bytes={FILE_SALTS.a} tone="data" label="Salt of file A" /></div>
          <div className="kd-row"><span>File key = HKDF(main key, salt, &quot;file key v1&quot;)</span><KdRun bytes={A} tone="key" label="Key of file A" limit={16} /></div>
        </div>
        <div className="kd-col">
          <h3>File B</h3>
          <div className="kd-row"><span>Salt stored beside the file</span><KdRun bytes={saltB} tone="data" label="Salt of file B" /></div>
          <div className="kd-row"><span>File key = HKDF(main key, salt, &quot;file key v1&quot;)</span><KdRun bytes={keyB} tone="key" label="Key of file B" limit={16} /></div>
        </div>
      </div>
      <label className="u-toggle"><input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /> Give file B the same salt as file A</label>
      <p className="u-verdict" role="status" aria-live="polite">
        {equal ? "Same salt, same key. Two files now share a key, and a nonce used in both would repeat under one key." : "Different salts, different keys. Each file has its own key, so a nonce used in one file cannot repeat in another."}
      </p>
    </section>
  )
}
