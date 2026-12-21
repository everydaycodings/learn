// The running chat, computed once on first use (never at import time: the registry imports every hero).
import { chat, steal, type Mode, type Reading, type Transcript } from "@/lib/ratchet"

let cached: Transcript | null = null
export const getChat = (): Transcript => (cached ??= chat())

const reads = new Map<string, Reading[]>()
/** What a thief holding `who`'s phone after `t` messages reads, under a scheme. Cached: the double ratchet takes a moment. */
export function thiefReads(t: number, who: "A" | "B", mode: Mode): Reading[] {
  const key = `${t}${who}${mode}`
  let r = reads.get(key)
  if (!r) { r = steal(getChat(), t, who, mode); reads.set(key, r) }
  return r
}
export const NAME = { A: "Alice", B: "Bob" } as const
