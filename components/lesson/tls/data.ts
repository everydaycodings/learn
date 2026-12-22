// Shared values for the TLS figures. Everything comes from lib/tls13.ts, which is checked against RFC 8448 and RFC 9846.
import { runHandshake, toHex, type Bytes } from "@/lib/tls13"

export const R = runHandshake()
export const hex = toHex
/** The first n bytes in hex, then an ellipsis when there are more. */
export const short = (b: Bytes, n = 8) => toHex(b.slice(0, n)) + (b.length > n ? "…" : "")
/** Hex in groups of one byte, for short values. */
export const spaced = (b: Bytes) => toHex(b).replace(/(..)/g, "$1 ").trim()
export const SCHEDULE_LABELS: Record<string, string> = {
  early: "Early Secret",
  derived1: "derived (for the next step)",
  handshake: "Handshake Secret",
  "c hs": "client handshake traffic secret",
  "s hs": "server handshake traffic secret",
  derived2: "derived (for the next step)",
  main: "Main Secret",
  "c ap": "client application traffic secret",
  "s ap": "server application traffic secret",
}
