"use client"
// Envelope encryption on real bytes for the level 2 scrolly. `show` is one of dek, lock, wrap, record, open, swap.
import { Scrolly } from "../scrolly"
import { DEK, HEADER_LEN, KEK_V1, PHOTO, RING_V1, contextOf, dataAad, demoStore, fromText, nonceFor, open, parseRecord, wrapAad, wrapKey, asText } from "@/lib/keymgmt"
import { gcm } from "@/lib/modes"
import { KmRun } from "./run"
import "./km.css"

type Show = "dek" | "lock" | "wrap" | "record" | "open" | "swap"
const HERE: Record<Show, number[]> = { dek: [0], lock: [0, 1, 2, 3], wrap: [0, 4, 5, 6], record: [7], open: [7, 8], swap: [8] }
const CTX = contextOf("ana")
const REC = demoStore().ana
const P = parseRecord(REC)!
const FILE = fromText(PHOTO.ana)
const LOCKED = gcm(FILE, DEK.ana, nonceFor("data", 1), dataAad(CTX))
const WRAPPED = wrapKey(KEK_V1, DEK.ana, nonceFor("wrap", 1), wrapAad(1, CTX))
const SEGMENTS: [string, number, string][] = [
  ["key id", 1, "data"], ["wrapped data key", WRAPPED.length, "lock"], ["file nonce", 12, "data"], ["locked file", P.ct.length, "lock"], ["tag", 16, "lock"],
]
const swapped = open(RING_V1, REC, contextOf("ben"))

function Figure({ show }: { show: string; cycle: boolean }) {
  const here = HERE[show as Show] ?? []
  const row = (i: number, label: string, node: React.ReactNode) => (
    <div className={`km-row ${here.includes(i) ? "is-here" : "is-off"}`} aria-current={here.includes(i) ? "step" : undefined}>
      <span>{label}</span>
      {node}
    </div>
  )
  return (
    <figure className="km-fig km-pass" role="group" aria-label="Envelope encryption on Ana's file, one value per row">
      <figcaption>{"Ana's file, step by step"}</figcaption>
      <div className="km-rows">
        {row(0, "Data key (DEK), new for this file", <KmRun bytes={DEK.ana} tone="key" label="Data key" limit={12} />)}
        {row(1, "File (plaintext)", <KmRun bytes={FILE} tone="data" label="File" limit={12} />)}
        {row(2, "Context: who and which file (public text)", <span className="km-text">{CTX}</span>)}
        {row(3, "Locked file = AES-GCM(data key, nonce, context, file)", <KmRun bytes={LOCKED.ct} tone="lock" label="Locked file" limit={12} />)}
        {row(4, "Main key v1 (KEK), kept in a safe place", <KmRun bytes={KEK_V1} tone="key" label="Main key version 1" limit={12} />)}
        {row(5, "Bound to the wrap: key id 1, then the context", <KmRun bytes={wrapAad(1, CTX)} tone="data" label="Associated data of the wrap" limit={12} />)}
        {row(6, "Wrapped key = nonce + AES-GCM(main key, ..., data key)", <KmRun bytes={WRAPPED} tone="lock" label="Wrapped key" limit={12} />)}
        <div className={`km-row ${here.includes(7) ? "is-here" : "is-off"}`} aria-current={here.includes(7) ? "step" : undefined}>
          <span>Stored record, {REC.length} bytes</span>
          <ul className="km-bar" aria-label="Parts of the stored record">
            {SEGMENTS.map(([name, n, tone]) => (
              <li key={name} className={`km-t-${tone}`} style={{ ["--n" as string]: n }}><b aria-hidden /><span>{name}, {n}</span></li>
            ))}
          </ul>
        </div>
        {row(8, show === "swap" ? "Ana's record read as Ben's file" : "Opening it again", <span className="km-text">{show === "swap" ? (swapped.ok ? asText(swapped.plaintext) : `Rejected: ${swapped.why}.`) : `Opens: "${PHOTO.ana}"`}</span>)}
      </div>
      <p className="km-note">The header before the locked file is {HEADER_LEN} bytes: 1 for the key id, {WRAPPED.length} for the wrapped key and 12 for the file nonce.</p>
    </figure>
  )
}

export const KeymgmtScrolly = ({ children }: { children: React.ReactNode }) => <Scrolly Figure={Figure}>{children}</Scrolly>
