import type { ReactNode } from "react"
import "./pu.css"

export function Code({ code, small = false, label }: { code: string; small?: boolean; label?: string }) {
  return (
    <ul className={`pu-code${small ? " pu-code--sm" : ""}`} aria-label={label ?? `Code ${code.split("").join(" ")}`}>
      {code.split("").map((d, i) => <li key={i}>{d}</li>)}
    </ul>
  )
}

export function Phone({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="pu-phone">
      <h4>{title}</h4>
      <ul className="pu-stack">{children}</ul>
    </div>
  )
}

export function Msg({ children, now = false, old = false }: { children: ReactNode; now?: boolean; old?: boolean }) {
  return <li className={`pu-msg${now ? " is-now" : ""}${old ? " is-old" : ""}`}>{children}</li>
}

export const fmt = (n: number) => n.toLocaleString("en-US")
