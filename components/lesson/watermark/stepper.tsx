"use client"
// The spread listing on the step player: pick a strength and a key, step through picture, pattern, embed, detect, threshold, attacks.
import { useMemo, useState } from "react"
import type { CodeListing } from "@/lib/lesson-types"
import { ALPHA, KEY, STRENGTH, W, H, detect, embed, normalTail, pattern, threshold } from "@/lib/watermark"
import { StepPlayer, type PlayerStep } from "../step-player"
import { LIMIT, f2, gray, runAttacks } from "./data"
import { GrayCanvas, ScoreBar } from "./picture"
import "./wm.css"

export function WmStepper({ listings }: { listings: CodeListing[] }) {
  const [s, setS] = useState(STRENGTH)
  const [key, setKey] = useState(KEY)
  const pat = useMemo(() => pattern(key, W * H), [key])
  const m = useMemo(() => embed(gray.px, key, s), [key, s])
  const dR = useMemo(() => detect(m, W, H, key), [m, key])
  const dW = useMemo(() => detect(m, W, H, key + 1), [m, key])
  const dN = useMemo(() => detect(gray.px, W, H, key), [key])
  const wrong = useMemo(() => {
    let worst = -99
    for (let k = 0; k < 1000; k++) worst = Math.max(worst, detect(m, W, H, 1000 + k * 7919).z)
    return worst
  }, [m])
  const attacks = useMemo(() => runAttacks(s, key), [s, key])

  const steps: PlayerStep[] = useMemo(() => [
    { title: "Make the picture", region: "picture",
      figure: <GrayCanvas px={gray.px} w={W} h={H} label="The grey picture" />,
      text: <p>The generator makes {W} × {H} pixels and turns each colour into one grey value from {Math.min(...gray.px)} to {Math.max(...gray.px)}. The same few lines give the same picture in every language.</p> },
    { title: "Make the pattern from the key", region: "pattern",
      figure: <GrayCanvas px={pat} signs w={W} h={H} label={`The pattern for key ${key}: white is +1, black is -1`} />,
      text: <p>Key {key} gives place 0 the sign {pat[0] > 0 ? "+1" : "−1"}, place 1 {pat[1] > 0 ? "+1" : "−1"}, place 2 {pat[2] > 0 ? "+1" : "−1"}, and so on for all {W * H} places. White is +1, black is −1.</p> },
    { title: "Embed: add the pattern", region: "embed",
      figure: <GrayCanvas px={m} w={W} h={H} label={`The marked picture, strength ${s}`} />,
      text: <p>Every value moves by {s}: place 0 goes from {gray.px[0]} to {m[0]}. {m.filter((v, i) => v !== gray.px[i]).length} of {m.length} values changed.</p> },
    { title: "Detect: multiply and add", region: "detect",
      figure: (
        <div className="wm-scores">
          <ScoreBar label="Marked picture, right key" z={dR.z} limit={LIMIT} />
          <ScoreBar label="Marked picture, key + 1" z={dW.z} limit={LIMIT} />
          <ScoreBar label="Original picture, right key" z={dN.z} limit={LIMIT} />
        </div>
      ),
      text: <p>For the marked picture, S = {dR.S}, Q = {dR.Q} and z = S ÷ √Q = {f2(dR.z)}. With key + 1, S is {dW.S}. S ÷ (4 × {dR.m}) = {f2(dR.score)}, near the strength {s}.</p> },
    { title: "Threshold: where chance stops", region: "threshold",
      figure: (
        <div className="wm-stats">
          <p><b>{f2(LIMIT)}</b><span>limit for 1 in {(1 / ALPHA).toLocaleString("en")}</span></p>
          <p><b>{normalTail(threshold(ALPHA)).toExponential(1)}</b><span>area of the bell curve beyond it</span></p>
          <p><b>{f2(wrong)}</b><span>highest of 1000 wrong keys</span></p>
        </div>
      ),
      text: <p>The limit is found by halving a gap 60 times until the bell-curve tail beyond it is 1 in a million. None of 1000 wrong keys got near it: the highest score was {f2(wrong)}.</p> },
    { title: "Attacks: damage it and look again", region: "attacks",
      figure: (
        <div className="wm-tablewrap">
          <table className="wm-table">
            <thead><tr><th scope="col">Attack</th><th scope="col" className="n">z</th><th scope="col">Result</th></tr></thead>
            <tbody>
              {["bright", "noise16", "round16", "half", "blur", "cut-unknown", "cut-known", "cut-search"].map((id) => { const a = attacks.find((x) => x.id === id)!; return <tr key={id}><td>{a.short}</td><td className="n">{f2(a.z)}</td><td>{a.z > a.limit ? "found" : "not found"}</td></tr> })}
            </tbody>
          </table>
        </div>
      ),
      text: <p>The same detector, run on damaged copies of the marked picture. Brightness changes nothing. Noise, rounding and painting over half lower the score but leave it above the limit. A blur or a cut the detector does not know about loses the mark.</p> },
  ], [pat, key, m, s, dR, dW, dN, wrong, attacks])

  const header = (
    <>
      <div className="u-field">
        <label htmlFor="wm-step-s">Strength (0 to 12)</label>
        <input id="wm-step-s" type="number" min={0} max={12} step={1} value={s} onChange={(e) => setS(Math.max(0, Math.min(12, Math.floor(+e.target.value || 0))))} />
      </div>
      <div className="u-field">
        <label htmlFor="wm-step-k">Key (a whole number)</label>
        <input id="wm-step-k" type="number" min={0} max={4294967295} step={1} value={key} onChange={(e) => setKey(Math.max(0, Math.min(4294967295, Math.floor(+e.target.value || 0))))} />
      </div>
    </>
  )
  return <StepPlayer label="Mark a picture and detect it, step by step" listings={listings} steps={steps} header={header} checkedLabel="Run in five languages: same output" />
}
