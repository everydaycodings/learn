"use client"
// Level 1: the same bytes as the page sees them and as the CDM reads them.
import { useId, useState } from "react"
import { data } from "./data"
import { FieldList, SIZE, type Kind } from "./parts"
import "./licfetch.css"

const rows = (hex: string, n: number) => Array.from({ length: n }, (_, i) => hex.slice(i * 32, i * 32 + 32).match(/../g)!.join(" "))
const hasKey = (hex: string) => { const i = hex.indexOf(data.contentKey); return i >= 0 && i % 2 === 0 }

export function WireView() {
  const uid = useId()
  const [kind, setKind] = useState<Kind>("request")
  const [who, setWho] = useState<"page" | "cdm">("page")
  const hex = data[kind]
  const shown = 8
  return (
    <section className="lf-wire u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>The same message seen by the page and by the CDM</p>
      <div className="lf-tabs" role="group" aria-label="Which message">
        {(["request", "response"] as const).map((k) => (
          <button key={k} type="button" className="u-btn-quiet" aria-pressed={kind === k} onClick={() => setKind(k)}>{k === "request" ? "The request" : "The response"}</button>
        ))}
      </div>
      <div className="lf-tabs" role="group" aria-label="Who is looking">
        {(["page", "cdm"] as const).map((w) => (
          <button key={w} type="button" className="u-btn-quiet" aria-pressed={who === w} onClick={() => setWho(w)}>{w === "page" ? "As the page sees it" : "As the CDM reads it"}</button>
        ))}
      </div>
      {who === "page" ? (
        <pre className="lf-dump mono" aria-label={`The first ${shown * 16} bytes of the ${kind}, in hex`}>{rows(hex, shown).join("\n")}{"\n…"}</pre>
      ) : (
        <FieldList kind={kind} />
      )}
      <p className="u-verdict" role="status" aria-live="polite">
        {who === "page"
          ? `The ${kind} is ${SIZE[kind]} bytes. The page can copy it, count it and send it on. It cannot tell the fields apart. Looking for the content key in all ${SIZE[kind]} bytes: ${hasKey(hex) ? "found." : "not there."}`
          : `The CDM knows the layout: ${data.layout[kind].length} fields. ${kind === "response" ? "Only the sealed license is locked, and only this device can open it." : "Everything here is readable by the license server, and none of it is secret."}`}
      </p>
    </section>
  )
}
