"use client"
// The listing on the generic step player: early exit, XOR-accumulate, the platform tool, the length check. The guess can be changed.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { GUESSES, SECRET, bytes, verify } from "@/lib/timing"
import { StepPlayer, type PlayerStep } from "../step-player"
import { BothRows, CompareRow } from "./compare"
import "./timing.css"

export function TimingStepper({ listings }: { listings: CodeListing[] }) {
  const [guess, setGuess] = useState("K7QX")
  const steps: PlayerStep[] = useMemo(() => {
    const v = verify(bytes(SECRET), bytes(guess))
    return [
      { title: "The early-exit compare", region: "early-exit", figure: <CompareRow guess={guess} mode="early" title="Early exit" />, text: <p>The loop looks at one pair of bytes per step and returns the moment a pair differs. For {guess} the work done tells how many leading characters match.</p> },
      { title: "XOR-accumulate", region: "xor-accumulate", figure: <CompareRow guess={guess} mode="xor" title="Constant time" />, text: <p>The loop starts from the length difference, then ORs in the XOR of each pair. Nothing branches on the data, so every guess takes 4 steps and the answer is only known at the end.</p> },
      { title: "The platform tool", region: "platform", figure: <BothRows guess={guess} />, text: <p>The same job done by the library: it is written and tested to take the same work whatever the contents. Use it in real code.</p> },
      { title: "Check the length, then compare", region: "verify", figure: <p className="u-cap">With a guess of {guess.length} characters the answer is <strong>{v.equal ? "equal" : "different"}</strong>.</p>, text: <p>A different length is refused at once, because the length of a tag is public. Same length goes to the platform tool.</p> },
    ]
  }, [guess])
  return (
    <StepPlayer label="Constant-time compare" listings={listings} steps={steps} checkedLabel="Run in all five languages: the step counts and answers on the page are the ones printed" header={
      <fieldset className="tm-ctl">
        <legend>Guess</legend>
        {GUESSES.map((g) => (<button key={g} type="button" className="u-btn-quiet mono" aria-pressed={guess === g} onClick={() => setGuess(g)}>{g}</button>))}
      </fieldset>
    } />
  )
}
