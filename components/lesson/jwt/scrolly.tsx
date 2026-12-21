"use client"
// The order of checks for the Level 2 scrolly. `show` is one of shape, alg, signature, type, time, who.
import { Scrolly } from "../scrolly"
import { TOKEN, verifyToken, type StepId } from "@/lib/jwt"
import { StatusIcon } from "./parts"
import "./jw.css"

const V = verifyToken(TOKEN)
type Show = "shape" | "alg" | "signature" | "type" | "time" | "who"
const HERE: Record<Show, StepId[]> = { shape: ["shape"], alg: ["alg"], signature: ["signature"], type: ["type"], time: ["exp", "nbf"], who: ["iss", "aud"] }
const ORDER: StepId[] = ["shape", "alg", "signature", "type", "exp", "nbf", "iss", "aud"]
const SEEN: Record<Show, number> = { shape: 0, alg: 1, signature: 2, type: 3, time: 5, who: 7 }

function OrderFigure({ show }: { show: string; cycle: boolean }) {
  const here = HERE[show as Show] ?? []
  const upto = SEEN[show as Show] ?? 0
  return (
    <figure className="scr-f jw-fig" role="group" aria-label="The checks, in order, on our token">
      <figcaption>The checks, in order, on our token</figcaption>
      <ol className="jw-list">
        {ORDER.map((id, i) => {
          const s = V.steps.find((x) => x.id === id)!
          const state = here.includes(id) ? "is-here" : i < upto ? "" : "is-off"
          return (
            <li key={id} className={state} aria-current={here.includes(id) ? "step" : undefined}>
              <StatusIcon status={i <= upto ? s.status : "unreached"} />
              <span>{i + 1}. {s.label}{i <= upto && <small>{s.note}</small>}</span>
            </li>
          )
        })}
      </ol>
    </figure>
  )
}

export const OrderScrolly = ({ children }: { children: React.ReactNode }) => <Scrolly Figure={OrderFigure}>{children}</Scrolly>
