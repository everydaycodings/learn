"use client"
// One CBC decryption of the last block, drawn row by row, ending with the padding check and the server's reply.
// Every byte comes from lib/oracle.ts. Only the last 4 of the 16 bytes of each block are drawn: that is where the padding sits.
import { DAMAGE, SERVERS, blockTrace, checkPadding, open, seal, toHex, type Bytes, type ServerId } from "@/lib/oracle"
import type { ReactNode } from "react"
import "./oracle.css"

export type Scene = {
  server: ServerId
  damage: string
  c: Bytes; d: Bytes; prev: Bytes; p: Bytes
  decrypted: boolean // false when the tag stopped the message before any decryption
  padding: string
  reply: string
  who: string
  what: string
}

export function scene(server: ServerId, damage: string): Scene {
  const dmg = DAMAGE.find((x) => x.id === damage)!
  const w = dmg.edit(seal(server))
  const r = open(server, w)
  const c = w.ct.slice(-16)
  const prev = w.ct.length > 16 ? w.ct.slice(-32, -16) : w.iv
  const t = blockTrace(c, prev)
  const pad = checkPadding(t.p)
  return {
    server, damage, ...t,
    decrypted: r.steps.includes("decrypt"),
    padding: pad.ok ? `valid: the last ${pad.n} bytes are all ${pad.n}` : `invalid: ${pad.why}`,
    reply: r.reply,
    who: SERVERS.find((s) => s.id === server)!.name,
    what: dmg.label,
  }
}

const tail = (b: Bytes) => b.slice(-4).map((x) => toHex([x]))

function Cells({ bytes, kind, padCount = 0 }: { bytes: string[]; kind: "lock" | "data"; padCount?: number }) {
  return (
    <>
      <span className="oracle-gap" aria-hidden>… </span>
      {bytes.map((b, i) => (
        <span key={i} className={`oracle-cell mono${kind === "lock" ? " oracle-cell--lock" : ""}${i >= bytes.length - padCount ? " oracle-cell--pad" : ""}`}>{b}</span>
      ))}
    </>
  )
}

/** stage 0 shows the first row only; stage 5 shows all six. */
export function Flow({ s, stage }: { s: Scene; stage: number }) {
  const skip = !s.decrypted
  const rows: { label: string; tag?: [string, string]; body: ReactNode; skip?: boolean }[] = [
    { label: "The last block of the ciphertext", tag: ["lock", "locked"], body: <Cells bytes={tail(s.c)} kind="lock" /> },
    { label: "Undo the AES encryption, using the key", tag: ["key", "uses the secret key"], skip, body: skip ? <>Not run: the tag failed first.</> : <Cells bytes={tail(s.d)} kind="data" /> },
    { label: "The block just before it (the starting value for the first block)", tag: ["lock", "locked, and public"], skip, body: skip ? <>Not needed.</> : <Cells bytes={tail(s.prev)} kind="lock" /> },
    { label: "XOR the two: the plaintext block", tag: ["data", "data"], skip, body: skip ? <>Not run.</> : <Cells bytes={tail(s.p)} kind="data" padCount={s.p[15] >= 1 && s.p[15] <= 4 ? s.p[15] : 0} /> },
    { label: "Check the padding", skip, body: <>{skip ? "Not run: the tag failed first." : s.padding}</> },
    { label: "Reply to the sender", body: <b>{s.reply}</b> },
  ]
  return (
    <ol className="oracle-flow" aria-label={`CBC decryption of the last block, ${rows.length} rows`}>
      {rows.map((r, i) => (
        <li key={i} className={`oracle-row${i > stage ? " is-off" : ""}${i === stage ? " is-now" : ""}${r.skip && i <= stage ? " is-skip" : ""}`}>
          <span className="oracle-n num" aria-hidden>{i + 1}</span>
          <div>
            <p className="oracle-l">{r.label}{r.tag && <span className={`oracle-tag oracle-tag--${r.tag[0]}`}>{r.tag[1]}</span>}</p>
            <p className="oracle-cells">{r.body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
