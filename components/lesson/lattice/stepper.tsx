"use client"
// Level 3: the listing and the same numbers, one @step at a time.
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { LwView, type Kind } from "./figures"
import "./lattice.css"

const STEPS: { region: Kind | string; kind: Kind; title: string; text: string }[] = [
  { region: "params", kind: "secret", title: "The secret and the public matrix", text: "The clock has 97 positions. The secret is four small numbers and stays with Alice. The public matrix is eight rows of four numbers from a fixed generator, so every language prints the same values." },
  { region: "keygen", kind: "public", title: "Public key: equations with errors", text: "For each row, multiply by the secret and add up on the clock, then add one small error. The results, b, are the public key. Without the errors this would be an easy puzzle." },
  { region: "encrypt", kind: "encrypt", title: "Hide one bit", text: "Pick some rows and add them: the sums of A give u and the sums of b give v. To hide a 1, turn v half a clock (48). A 0 adds nothing." },
  { region: "decrypt", kind: "decrypt", title: "Read it back", text: "Alice takes u·s away from v. Her secret cancels the equations, leaving the bit's position plus the added-up errors. Near 0 means 0, more than a quarter turn from 0 means 1." },
  { region: "share", kind: "share", title: "Share a key", text: "Bob hides eight random bits, one after the other, each with a different set of rows. Alice reads them back. Both now hold the same byte." },
  { region: "noise", kind: "noise", title: "When the errors are too big", text: "Try every set of rows and both bits at two error sizes. Size 1 never fails. Size 9 can push the added-up error past 24 and a few messages decrypt wrong." },
]

export function LatticeStepper({ listings }: { listings: CodeListing[] }) {
  const steps: PlayerStep[] = STEPS.map((s) => ({ title: s.title, region: s.region, figure: <LwView kind={s.kind} />, text: <p>{s.text}</p> }))
  return <StepPlayer label="Toy learning with errors, step by step" listings={listings} steps={steps} checkedLabel="Run here in five languages: same output in all" />
}
