"use client"
// Level 2 deep dive. `show` is one of: secrets, public, sign, verify.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { HsView, type Kind } from "./figures"
import "./hashsig.css"

const TITLE: Record<string, string> = { secrets: "The secrets", public: "The public key", sign: "Signing PAY BOB 5", verify: "Verifying" }

function HsFigure({ show }: { show: string; cycle: boolean }) {
  return (
    <figure className="scr-f" role="group" aria-label={TITLE[show]}>
      <figcaption>{TITLE[show]}</figcaption>
      <HsView kind={show as Kind} />
    </figure>
  )
}
export const HashsigScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={HsFigure}>{children}</Scrolly>
