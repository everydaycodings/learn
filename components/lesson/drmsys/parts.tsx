"use client"
// Small pieces shared by the scrolly figures, the stepper and the labs. All values come from lib/drmsys.ts.
import { cpix, fromHex, type CpixMode } from "@/lib/drmsys"
import "./drmsys.css"

export type Field = { hex: string; name: string; note: string; id?: boolean; isNew?: boolean }

export function Fields({ rows, label }: { rows: Field[]; label: string }) {
  return (
    <ul className="ds-fields" aria-label={label}>
      {rows.map((r, i) => (
        <li key={i} className={[r.id ? "is-id" : "", r.isNew ? "is-new" : ""].join(" ").trim() || undefined}>
          <code>{r.hex}</code>
          <div><b>{r.name}</b> <span>{r.note}</span></div>
        </li>
      ))}
    </ul>
  )
}

const GROUPS: [number, number][] = [[0, 4], [4, 6], [6, 8], [8, 16]]

/** The 16 bytes of a key ID in four groups. `swapped` marks the bytes that sit in a different place from the ones in the row above. */
export function KidRow({ hex, label, caption, other }: { hex: string; label: string; caption: string; other?: string }) {
  const b = fromHex(hex), o = other ? fromHex(other) : null
  return (
    <div className="ds-row">
      <p className="ds-rl">{label}</p>
      <ul className="ds-grp" aria-label={`${label}: ${hex}`}>
        {GROUPS.map(([a, z]) => (
          <li key={a}>
            <span className="ds-cells">
              {b.slice(a, z).map((v, i) => <span key={i} className={`ds-cell${o && o[a + i] !== v ? " is-moved" : ""}`}>{v.toString(16).padStart(2, "0")}</span>)}
            </span>
          </li>
        ))}
      </ul>
      <p className="ds-gcap">{caption}</p>
    </div>
  )
}

export const short = (s: string, n = 24) => (s.length > n ? `${s.slice(0, n)}…` : s)

/** A CPIX document from lib/drmsys.ts. Long base64 values are cut for reading; the document itself is not cut. */
export function CpixDoc({ mode }: { mode: CpixMode }) {
  const xml = cpix(mode).replace(/>([A-Za-z0-9+/=]{40,})</g, (_, b: string) => `>${b.slice(0, 32)}...<`)
  const what = { request: "A CPIX request: key IDs and systems, no key", response: "A CPIX response: the labels for each system, still no key", test: "A CPIX test document with a made-up key in the clear" }[mode]
  return <pre className="ds-code" aria-label={what}>{xml}</pre>
}
