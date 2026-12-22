// Small shared pieces: a number chip (open, locked or key) and the padlock and key icons.
import type { ReactNode } from "react"

export const LockIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
    <rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M5 7 V5 a3 3 0 0 1 6 0 V7" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)
export const KeyIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
    <circle cx="5" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M8 8 H14 M12 8 V11" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

export function Chip({ kind, children, label }: { kind: "open" | "locked" | "key"; children: ReactNode; label?: string }) {
  return (
    <span className={`homo-chip num${kind === "locked" ? " homo-chip--locked" : kind === "key" ? " homo-chip--key" : ""}`}>
      {kind === "locked" && <LockIcon />}
      {kind === "key" && <KeyIcon />}
      {children}
      {label && <small>{label}</small>}
    </span>
  )
}

export function Row({ title, off, children }: { title: string; off?: boolean; children: ReactNode }) {
  return (
    <li className={`homo-row${off ? " is-off" : ""}`}>
      <b>{title}</b>
      <div className="homo-vals">{children}</div>
    </li>
  )
}
