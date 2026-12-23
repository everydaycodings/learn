// The key drawn in its parts, with the checksum and the hash computed by lib/apikey.ts. Shared by the hero, the builder and the figures.
import { crcHex, hashSecret, makeKey, parseKey, pretend, hex, type Env } from "@/lib/apikey"

export const DEMO = pretend(1)
export const demoKey = (env: Env = "live") => makeKey(env, DEMO.id, DEMO.secret)

export type Part = { name: string; text: string; kind: "plain" | "data" | "secret" }

/** The five pieces of a key, in order, for the key made from pretend(1). */
export function partsOf(env: Env = "live"): Part[] {
  const key = demoKey(env)
  const p = parseKey(key)
  if (!p.ok) throw new Error("demo key")
  return [
    { name: "service", text: "exa", kind: "plain" },
    { name: "environment", text: p.env, kind: "plain" },
    { name: "id (public)", text: p.id, kind: "data" },
    { name: "secret", text: p.secret, kind: "secret" },
    { name: "checksum", text: p.check, kind: "data" },
  ]
}

export const DEMO_ID = hex(DEMO.id)
export const DEMO_HASH = hashSecret(hex(DEMO.secret))
export const short = (s: string, n = 8) => (s.length > n ? s.slice(0, n) + "…" : s)
export { crcHex }

/** The key as a row of labelled boxes. `upto` counts how many parts show; `fresh` marks the last one added; `cut` shortens long values. */
export function KeyParts({ parts, upto = parts.length, fresh = -1, cut = false }: { parts: Part[]; upto?: number; fresh?: number; cut?: boolean }) {
  return (
    <ul className="ak-key" aria-label="The key, one part at a time">
      {parts.slice(0, upto).map((p, i) => (
        <li key={p.name} className={`${p.kind === "data" ? "is-data" : p.kind === "secret" ? "is-secret" : ""}${i === fresh ? " is-new" : ""}`}>
          <span className="mono">{cut && p.text.length > 12 ? p.text.slice(0, 8) + "…" : p.text}</span>
          <span className="ak-name">{p.name}</span>
        </li>
      ))}
    </ul>
  )
}
