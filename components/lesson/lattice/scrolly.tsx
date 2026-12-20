"use client"
// Level 2 deep dive. `show` is one of the figure kinds: secret, public, encrypt, decrypt, share.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { LwView, type Kind } from "./figures"
import "./lattice.css"

const TITLE: Record<string, string> = { secret: "The secret and the public matrix", public: "The public key", encrypt: "Hiding a 1", decrypt: "Reading it back", share: "Sharing a one-byte key" }

function LatticeFigure({ show }: { show: string; cycle: boolean }) {
  return (
    <figure className="scr-f lt-scr" role="group" aria-label={TITLE[show]}>
      <figcaption>{TITLE[show]}</figcaption>
      <LwView kind={show as Kind} />
    </figure>
  )
}
export const LatticeScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={LatticeFigure}>{children}</Scrolly>
