import type { ReactNode } from "react"
import { attr, parse, type Verdict } from "@/lib/saml"

export const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s)
const WORD = { pass: "pass", fail: "FAIL", skipped: "skipped", unreached: "not reached" } as const
/** Plain words for each check, in the order the app runs them. */
export const PLAIN: Record<string, string> = {
  parse: "The document is well formed",
  ids: "No two parts share an ID",
  shape: "There is one assertion, in the expected place",
  reference: "The signature names the assertion it sits in",
  signature: "The signature fits the assertion exactly",
  issuer: "It comes from our company login",
  time: "It is fresh enough",
  audience: "It was written for this app",
  recipient: "It was addressed to this app's door",
  reply: "It answers a login this app started",
  replay: "It has not been used before",
}

export function Checklist({ verdict, label }: { verdict: Verdict; label: string }) {
  return (
    <ol className="sm-checks" aria-label={label}>
      {verdict.rows.map((s) => (
        <li key={s.id} data-status={s.status}>
          <span className="sm-st">{WORD[s.status]}</span>
          <span>{PLAIN[s.id]} <span className="mono">({s.id})</span></span>
          {s.note && s.status !== "unreached" ? <span className="sm-note">{s.note}</span> : null}
        </li>
      ))}
    </ol>
  )
}

export const Box = ({ title, children, key_ }: { title: string; children: ReactNode; key_?: boolean }) => (
  <p className={key_ ? "sm-box sm-box--key" : "sm-box"}><b>{title}</b><span className="mono">{children}</span></p>
)

/** A document, one line per element. tags marks lines by their ID; the Signature line gets an amber edge and a word. */
export function DocView({ text, tags = {}, label, cutHex = true }: { text: string; tags?: Record<string, string>; label: string; cutHex?: boolean }) {
  const els = parse(text) ?? []
  const lines = text.split("\n").filter((l) => l.trim() !== "")
  return (
    <pre className="sm-doc mono" aria-label={label}>
      {lines.map((l, i) => {
        const e = els[i]
        const id = e ? attr(e, "ID") : undefined
        const isSig = e?.name === "Signature"
        const shown = cutHex ? l.replace(/(Digest|SignatureValue)=([0-9a-f]{8})[0-9a-f]+/g, "$1=$2…") : l
        return (
          <span key={i} className={id && tags[id] ? "sm-hit" : isSig ? "sm-sig" : undefined}>
            {shown}
            {id && tags[id] ? <span className="sm-tag">{`  <- ${tags[id]}`}</span> : isSig ? <span className="sm-tag">{"  <- the signature"}</span> : null}
          </span>
        )
      })}
    </pre>
  )
}
