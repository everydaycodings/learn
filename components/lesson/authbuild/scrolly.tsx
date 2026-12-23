"use client"
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { STEPS, type State } from "@/lib/authbuild"
import "./authbuild.css"

const FIELDS: [keyof State, string][] = [["users", "User"], ["accounts", "Account"], ["sessions", "Sessions"], ["tokens", "Tokens"], ["factor", "Second factor"], ["audit", "Audit rows"], ["jar", "Cookies"]]

function Col({ name, s, prev }: { name: string; s: State; prev: State | null }) {
  return (
    <div className="ab-col">
      <h4>{name}</h4>
      <dl className="ab-dl">
        {FIELDS.map(([k, label]) => (
          <div key={k} style={{ display: "contents" }}>
            <dt>{label}</dt>
            <dd className={prev && prev[k] !== s[k] ? "is-new" : undefined}>{k === "jar" && s[k] !== "none" && s[k] !== "cleared" ? <span className="ab-jar">{s[k]}</span> : String(s[k])}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  const i = Math.max(0, STEPS.findIndex((s) => s.id === show))
  const s = STEPS[i]
  const prev = i > 0 ? STEPS[i - 1] : null
  return (
    <figure className="ab-stp u-panel" aria-label={`State after: ${s.title}`}>
      <p><b>{i + 1}. {s.title}.</b> {s.request}.</p>
      <div className="ab-cols">
        <Col name="Better Auth, SQLite" s={s.ts} prev={prev?.ts ?? null} />
        <Col name="FastAPI, SQLite" s={s.py} prev={prev?.py ?? null} />
      </div>
      <p className="u-cap">Bold means it changed in this step. Captured by running both servers in examples/auth-e2e.</p>
    </figure>
  )
}
export function AuthbuildScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
