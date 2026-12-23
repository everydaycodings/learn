"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { TABLES } from "@/lib/authplan"
import { TableCard, byId } from "./cards"
import "./ap.css"

const ONE: Record<string, string[]> = { users: ["users"], accounts: ["accounts"], sessions: ["sessions"], tokens: ["tokens"], twofactor: ["twofactor", "recovery"], audit: ["audit"] }

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "map") {
    return (
      <figure className="scr-f" role="group" aria-label="How the tables point at users">
        <figcaption>Every table points at users.id</figcaption>
        <ul className="ap-rel">
          {TABLES.filter((t) => t.id !== "users").map((t) => (
            <li key={t.id}><span className="mono">{t.name}.user_id</span> points at <span className="mono">users.id</span>{t.id === "audit" ? ": ON DELETE SET NULL, so the event outlives the person" : ": ON DELETE CASCADE, so the row goes with the person"}</li>
          ))}
        </ul>
      </figure>
    )
  }
  return (
    <figure className="scr-f" role="group" aria-label="A table and the reason for each column">
      <figcaption>Each column and why it is there</figcaption>
      <div className="ap-fig">{byId(...(ONE[show] ?? ["users"])).map((t) => <TableCard key={t.id} table={t} />)}</div>
    </figure>
  )
}
export function AuthplanScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
