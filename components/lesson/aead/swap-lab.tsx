"use client"
// Associated data: a valid sealed record is moved from one row to another. With the row sealed as associated data it fails.
import { useId, useMemo, useState } from "react"
import { CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react"
import { ENC_KEY, MESSAGE, NONCE, fromText, gcm, gcmOpen, text } from "@/lib/aead"
import { Run } from "./bytes"
import "./ae.css"

export function SwapLab() {
  const uid = useId()
  const [sealRow, setSealRow] = useState(false)
  const [moved, setMoved] = useState(true)
  const r = useMemo(() => {
    const aad = sealRow ? fromText("row=17") : []
    const rec = gcm(MESSAGE, ENC_KEY, NONCE, aad) // row 17 holds Alice's payment
    const readAs = moved ? "row=42" : "row=17"
    const pt = gcmOpen(rec.ct, rec.tag, ENC_KEY, NONCE, sealRow ? fromText(readAs) : [])
    return { rec, readAs, pt }
  }, [sealRow, moved])

  return (
    <section className="ae-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Move a record to another row</p>
      <div className="ae-btns">
        <label className="u-toggle"><input type="checkbox" checked={sealRow} onChange={(e) => setSealRow(e.target.checked)} /> Seal the row number as associated data</label>
        <label className="u-toggle"><input type="checkbox" checked={moved} onChange={(e) => setMoved(e.target.checked)} /> The attacker copies row 17&apos;s record into row 42</label>
      </div>
      <div className="ae-out">
        <p className="ae-line"><b>Record in the database</b> <Run bytes={r.rec.ct} tone="lock" label="Ciphertext" /> <Run bytes={r.rec.tag} tone="key" label="Tag" limit={6} /></p>
        <p className="ae-line"><b>Sealed with</b> <span className="mono">{sealRow ? "row=17 as associated data" : "no associated data"}</span></p>
        <p className="ae-line"><b>The app reads it as</b> <span className="mono">{r.readAs}</span> <span>{moved ? "(the record was moved)" : "(it is where it started)"}</span></p>
      </div>
      <div className="ae-card" aria-live="polite">
        <h3>Result</h3>
        <p className="ae-verdict is-ok">
          {r.pt ? (moved ? <WarningCircle size={20} weight="fill" aria-hidden /> : <CheckCircle size={20} weight="fill" aria-hidden />) : <XCircle size={20} weight="fill" aria-hidden />}
          <span>{r.pt ? `Accepted: ${text(r.pt)}` : "Rejected: the tag does not fit this row"}</span>
        </p>
        <p className="u-verdict">
          {r.pt && moved ? "Row 42's owner now sees row 17's payment, and the cryptography raised no alarm. The ciphertext was genuine, only in the wrong place." : r.pt ? "Accepted, as it should be: the record is in its own row." : "The row number was part of what the tag covers, so a record only opens in the row it was sealed for. The row number itself was never encrypted."}
        </p>
      </div>
    </section>
  )
}
