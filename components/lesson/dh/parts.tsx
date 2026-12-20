// Small pieces shared by the Diffie–Hellman figures: paint chips, number tags and the paint mixing sum.
import type { ReactNode } from "react"

/** The paint scheme. It avoids amber, red and the data blue, which mean key, locked and data in every diagram on this site. */
export const COMMON = { name: "teal", hex: "#14b8a6" }
export const SECRETS = [
  { id: "violet", name: "violet", hex: "#8b5cf6" },
  { id: "lime", name: "lime", hex: "#84cc16" },
  { id: "magenta", name: "magenta", hex: "#c026d3" },
] as const
export type Secret = (typeof SECRETS)[number]

const toRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
/** Mix paints by weight: [hex, parts][] gives the colour of that many parts of each, as a hex string. */
export function blend(parts: [string, number][]): string {
  const total = parts.reduce((s, [, w]) => s + w, 0)
  const rgb = [0, 1, 2].map((c) => Math.round(parts.reduce((s, [h, w]) => s + toRgb(h)[c] * w, 0) / total))
  return "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("")
}

/** One part of the common paint and one part of a secret paint. */
export const mixOf = (secret: string) => blend([[COMMON.hex, 1], [secret, 1]])
/** Two parts of the received pot (common plus the other's secret) and one part of your own secret: one part of each paint in all. */
export const shared = (a: string, b: string) => blend([[COMMON.hex, 1], [a, 1], [b, 1]])

type ChipKind = "secret" | "public" | "shared"
export function Chip({ hex, label, note, kind = "public" }: { hex: string; label: string; note?: string; kind?: ChipKind }) {
  return (
    <span className={`dh-chip${kind === "secret" ? " is-secret" : kind === "shared" ? " is-shared" : ""}`}>
      <i style={{ background: hex }} aria-hidden />
      <span><b>{label}</b>{note && <small>{note}</small>}</span>
    </span>
  )
}

/** A number with its name: blue for something public, amber for a secret. */
export function Num({ label, value, tone = "data", hot }: { label: string; value: ReactNode; tone?: "data" | "key" | "lock"; hot?: boolean }) {
  return (
    <span className={`dh-num${tone === "key" ? " is-key" : tone === "lock" ? " is-lock" : ""}${hot ? " is-hot" : ""}`}>
      <small>{label}</small><b>{value}</b>
    </span>
  )
}
