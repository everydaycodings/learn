"use client"
// Small pieces shared by the figures: a hash cut at the prefix, and a reply drawn as rows.
import { PREFIX_LEN, splitHash, type Row } from "@/lib/breach"
import "./bp.css"

export function HashSplit({ hash, n = PREFIX_LEN }: { hash: string; n?: number }) {
  const { prefix, suffix } = splitHash(hash, n)
  return (
    <>
      <p className="bp-hash mono" aria-label={`SHA-1 ${hash}: prefix ${prefix}, suffix ${suffix}`}>
        <span className="bp-pre">{prefix}</span><span className="bp-suf">{suffix}</span>
      </p>
      <p className="bp-tags"><span><b>{prefix}</b> prefix: {n} characters, sent</span><span><b>rest</b> suffix: {suffix.length} characters, kept here</span></p>
    </>
  )
}

/** A reply as rows. `mine` marks the row that matches our suffix; `padRows` is how many count-0 rows follow, shown as one line. */
export function Reply({ rows, mine, padRows = 0, label }: { rows: Row[]; mine?: string; padRows?: number; label: string }) {
  return (
    <ul className="bp-rows mono" aria-label={label}>
      {rows.map((r) => (
        <li key={r.suffix} data-mine={r.suffix === mine ? "" : undefined}>
          <span>{r.suffix}</span><span>:{r.count}{r.suffix === mine ? " (yours)" : ""}</span>
        </li>
      ))}
      {padRows > 0 && <li data-pad=""><span>... {padRows.toLocaleString("en-US")} padding rows</span><span>:0 each</span></li>}
    </ul>
  )
}
