"use client"
// AES on the generic step player: live plaintext and key inputs, round ticks, and the state grids for each step.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise, ArrowRight, WarningCircle } from "@phosphor-icons/react"
import { EXAMPLE, SHIFT_FROM, followIndex, parseBlock, toHex, trace, type Bytes, type Op, type TraceStep } from "@/lib/aes"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import { StateGrid } from "../state-grid"
import "./aes.css"
import "./stepper.css"

const TRANSFORMS = new Set<Op>(["sub-bytes", "shift-rows", "mix-columns", "add-round-key"])

const NAME: Record<Op, string> = {
  input: "Plaintext",
  "key-expansion": "Key expansion",
  "add-round-key": "AddRoundKey",
  "sub-bytes": "SubBytes",
  "shift-rows": "ShiftRows",
  "mix-columns": "MixColumns",
  output: "Ciphertext",
}
const hx = (b: number) => b.toString(16).padStart(2, "0")
const col = (s: Bytes, c: number) => s.slice(c * 4, c * 4 + 4).map((b) => `0x${hx(b)}`).join(" ")

// ShiftRows operations applied to the state before / after a step: our byte only moves on ShiftRows.
const shiftsAfter = (s: TraceStep) => (s.op === "input" || s.op === "key-expansion" ? 0 : s.op === "sub-bytes" ? s.round - 1 : s.round)
const shiftsBefore = (s: TraceStep) => (s.op === "shift-rows" ? s.round - 1 : shiftsAfter(s))

const title = (s: TraceStep) => (s.op === "input" || s.op === "output" || s.op === "key-expansion" ? NAME[s.op] : `Round ${s.round} · ${NAME[s.op]}`)

function explain(s: TraceStep): string {
  switch (s.op) {
    case "input":
      return "The 16 plaintext bytes fill a 4×4 grid column by column. AES works on this grid, called the state, and never on the raw string."
    case "key-expansion":
      return "The 16-byte key stretches into 11 round keys, one per round plus one to start. Round key 0 is the key itself, shown here in amber."
    case "add-round-key": {
      const k = s.roundKey!
      return `XOR every state byte with the matching round key byte. The first one is 0x${hx(s.before[0])} ^ 0x${hx(k[0])} = 0x${hx(s.state[0])}. This is the only step that uses the key.`
    }
    case "sub-bytes":
      return `Each byte is swapped for its S-box entry, a fixed lookup table. 0x${hx(s.before[0])} becomes 0x${hx(s.state[0])}. This is the only non-linear step, and it hides the link between input and output.`
    case "shift-rows":
      return "Row 0 stays put, row 1 slides left by one, row 2 by two, row 3 by three. Bytes from one column now land in every column."
    case "mix-columns":
      return `Each column is multiplied by a fixed matrix over GF(2⁸), so every output byte depends on all four input bytes. Column 0 turns from ${col(s.before, 0)} into ${col(s.state, 0)}.`
    case "output":
      return `The state after the last AddRoundKey is the ciphertext, read back column by column: ${toHex(s.state)}.`
  }
}

function problem(text: string, what: string) {
  const hexish = /^[0-9a-f\s]*$/i.test(text)
  const n = hexish ? text.replace(/\s+/g, "").length : text.length
  return `${what} needs 32 hex digits or exactly 16 characters. You have ${n}${hexish ? " hex digits" : " characters, and not all are hex"}.`
}

function figure(s: TraceStep, n: number) {
  const changed = s.op === "sub-bytes" || s.op === "mix-columns" || s.op === "add-round-key" ? s.state.map((b, k) => b !== s.before[k]) : undefined
  // Bytes this step touched: moved (ShiftRows) or changed value. Drawn emphasised so the eye finds them.
  const touched = s.op === "shift-rows" ? SHIFT_FROM.flatMap((from, k) => (from !== k ? [k] : [])) : changed?.flatMap((c, k) => (c ? [k] : []))
  const ringIn = followIndex(0, shiftsBefore(s)), ringOut = followIndex(0, shiftsAfter(s))
  const keyGrid = s.roundKey && <StateGrid bytes={s.roundKey} label={`Round key ${s.round}`} tone="key" animKey={`k${n}`} />
  return (
    <div className="sp-row">
      {TRANSFORMS.has(s.op) && (
        <>
          <div className="sp-item is-faint">
            <StateGrid bytes={s.before} label={`State before ${title(s)}`} animKey={`b${n}`} ring={ringIn} />
            <span className="u-cap">Before</span>
          </div>
          <span className="sp-op" aria-hidden>{s.op === "add-round-key" ? "⊕" : <ArrowRight weight="bold" />}</span>
        </>
      )}
      {s.op === "add-round-key" && keyGrid && (
        <>
          <div className="sp-item">{keyGrid}<span className="u-cap">Round key {s.round}</span></div>
          <span className="sp-op" aria-hidden>=</span>
        </>
      )}
      <div className="sp-item">
        <StateGrid bytes={s.state} label={`State, ${title(s)}`} moveFrom={s.op === "shift-rows" ? SHIFT_FROM : undefined} changed={changed} highlight={touched} animKey={n} ring={ringOut} tone={s.op === "output" ? "lock" : "data"} />
        <span className="u-cap">{s.op === "output" ? "Ciphertext" : TRANSFORMS.has(s.op) ? "After" : "State"}</span>
      </div>
      {s.op === "key-expansion" && keyGrid && <div className="sp-item">{keyGrid}<span className="u-cap">Round key {s.round}</span></div>}
    </div>
  )
}

function ourByte(s: TraceStep) {
  const moves = s.op !== "input" && s.op !== "key-expansion" && s.op !== "output"
  return (
    <p className="sp-extra aes-our">
      <i aria-hidden /> Our byte: <b className="mono">{hx(s.before[followIndex(0, shiftsBefore(s))])}</b>
      {moves && <> → <b className="mono">{hx(s.state[followIndex(0, shiftsAfter(s))])}</b></>}
    </p>
  )
}

export function AesStepper({ listings }: { listings: CodeListing[] }) {
  const [pt, setPt] = useState(EXAMPLE.plaintext)
  const [key, setKey] = useState(EXAMPLE.key)
  const [run, setRun] = useState({ pt: parseBlock(EXAMPLE.plaintext)!, key: parseBlock(EXAMPLE.key)! })

  const trc = useMemo(() => trace(run.pt, run.key), [run])
  const steps: PlayerStep[] = useMemo(
    () => trc.map((s, n) => ({
      title: title(s),
      region: s.op === "input" || s.op === "output" ? "encrypt" : s.op,
      figure: figure(s, n),
      text: <p>{explain(s)}</p>,
      extra: ourByte(s),
    })),
    [trc],
  )
  const ticks = useMemo(() => Array.from({ length: 11 }, (_, r) => ({ at: trc.findIndex((s) => s.round === r && s.op !== "input"), label: String(r) })), [trc])

  function edit(which: "pt" | "key", v: string) {
    ;(which === "pt" ? setPt : setKey)(v)
    const b = parseBlock(v)
    const other = parseBlock(which === "pt" ? key : pt)
    if (b && other) setRun(which === "pt" ? { pt: b, key: other } : { pt: other, key: b })
  }
  function reset() {
    setPt(EXAMPLE.plaintext)
    setKey(EXAMPLE.key)
    setRun({ pt: parseBlock(EXAMPLE.plaintext)!, key: parseBlock(EXAMPLE.key)! })
  }

  const header = (
    <>
      <Field id="st-pt" label="Plaintext" value={pt} error={parseBlock(pt) ? null : problem(pt, "Plaintext")} onChange={(v) => edit("pt", v)} />
      <Field id="st-key" label="Key" value={key} error={parseBlock(key) ? null : problem(key, "Key")} onChange={(v) => edit("key", v)} />
      <div className="st-result sp-wide">
        <span className="u-cap">Ciphertext</span>
        <output className="mono num" aria-label="Ciphertext hex">{toHex(trc[trc.length - 1].state)}</output>
        <button type="button" className="u-link" onClick={reset} disabled={pt === EXAMPLE.plaintext && key === EXAMPLE.key}>
          <ArrowCounterClockwise size={14} aria-hidden /> Reset to FIPS-197 example
        </button>
      </div>
    </>
  )

  return <StepPlayer label="Implement AES step by step" listings={listings} steps={steps} ticks={ticks} header={header} checkedLabel="Checked against FIPS-197" />
}

function Field({ id, label, value, error, onChange }: { id: string; label: string; value: string; error: string | null; onChange: (v: string) => void }) {
  return (
    <div className="u-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="mono" value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} autoComplete="off" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} />
      {error && <p id={`${id}-err`} className="u-err" role="alert"><WarningCircle size={16} weight="fill" aria-hidden /> {error}</p>}
    </div>
  )
}
