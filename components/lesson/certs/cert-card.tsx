// One toy certificate as a note with fields. `changed` lists field ids (the ids of EDITS in lib/certs.ts) to mark as edited.
import type { Cert } from "@/lib/certs"
import { pairOf, sigText } from "./data"

export function CertCard({ c, changed = [], title }: { c: Cert; changed?: string[]; title?: string }) {
  const row = (id: string, k: string, v: string, cls = "") => (
    <div key={id} className={`${cls}${changed.includes(id) ? " is-changed" : ""}`.trim() || undefined}><dt>{k}</dt><dd className="ct-mono">{v}</dd></div>
  )
  return (
    <div className="ct-cert">
      <h4>{title ?? c.subject}</h4>
      <dl className="ct-kv">
        {row("subject", "subject", c.subject)}
        {c.names.length > 0 && row("names", "names", c.names.join(", "))}
        {row("key", "public key", pairOf(c), "is-key")}
        {row("issuer", "issuer", c.issuer)}
        {row("from", "valid from", c.from)}
        {row("to", "valid to", c.to)}
        {row("ca", "CA", c.ca ? "yes" : "no")}
        {row("pathLen", "path length", c.pathLen === null ? "no limit" : String(c.pathLen))}
        <div className="ct-sig"><dt>signature</dt><dd className="ct-mono">{sigText(c)}</dd></div>
      </dl>
    </div>
  )
}
