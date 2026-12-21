"use client"
// Level 3: the lamport listing and the same numbers, one @step at a time.
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { HsView } from "./figures"
import { LeakView } from "./leak"
import "./hashsig.css"

export function HashsigStepper({ listings }: { listings: CodeListing[] }) {
  const steps: PlayerStep[] = [
    { title: "Keys: 16 secrets and their hashes", region: "keygen", figure: <HsView kind="secrets" />, text: <p>Two secrets for each of the 8 positions, each the hash of a seed and its place. The public key is the hash of every secret. A real key does this for 256 positions.</p> },
    { title: "Sign: show one secret per bit", region: "sign", figure: <HsView kind="sign" />, text: <p>The digest of PAY BOB 5 is 01100101. For each bit the signer shows the secret for that value. The other secret of the pair is never sent.</p> },
    { title: "Verify: hash and compare", region: "verify", figure: <HsView kind="verify" />, text: <p>The verifier recomputes the digest from the message it received, hashes each shown secret, and compares with the public hash for that bit. The wrong length is refused first.</p> },
    { title: "Sign a second message: the leak", region: "leak", figure: <LeakView second="PAY EVE 500" />, text: <p>Reusing the key shows the second secret of every position where the two digests differ. Here that is 4 positions, so 12 of 16 secrets are known, and the attacker can sign 16 of the 256 digests.</p> },
  ]
  return <StepPlayer label="A Lamport signature, step by step" listings={listings} steps={steps} checkedLabel="Run here in five languages: all print the same output" />
}
