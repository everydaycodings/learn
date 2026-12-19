"use client"
// The AES figure for the deep-dive scrolly. `show` is "<operation>/<round>", e.g. "shift-rows/1".
import type { ReactNode } from "react"
import { EXAMPLE, SBOX, SHIFT_FROM, expandKey, followIndex, parseBlock, trace, xtime, type Bytes } from "@/lib/aes"
import { Scrolly, useCycle } from "../scrolly"
import { StateGrid } from "../state-grid"
import "./scrolly.css"

type Op = "key-expansion" | "sub-bytes" | "shift-rows" | "mix-columns" | "add-round-key"

const KEY = parseBlock(EXAMPLE.key)!
const KEYS = expandKey(KEY)
const TRACE = trace(parseBlock(EXAMPLE.plaintext)!, KEY)
const hex = (b: number) => b.toString(16).padStart(2, "0")
const words = (b: Bytes) => b.map(hex).join("").match(/.{8}/g)!.join(" ")
const MATRIX = [[2, 3, 1, 1], [1, 2, 3, 1], [1, 1, 2, 3], [3, 1, 1, 2]]
const OP_NAME: Record<Op, string> = {
  "key-expansion": "Key expansion", "sub-bytes": "SubBytes", "shift-rows": "ShiftRows", "mix-columns": "MixColumns", "add-round-key": "AddRoundKey",
}

const Op = ({ children }: { children: string }) => <span className="scr-op" aria-hidden>{children}</span>

function AesFigure({ show, cycle }: { show: string; cycle: boolean }) {
  const [op, r] = show.split("/") as [Op, string]
  const round = Number(r)
  const step = (o: Op) => TRACE.find((s) => s.op === o && s.round === round)!
  const i = useCycle(16, 1800, cycle && op === "sub-bytes")
  const col = useCycle(4, 2600, cycle && op === "mix-columns")
  const title = `${OP_NAME[op]}, round ${round}`
  const here = followIndex(0, op === "shift-rows" ? round - 1 : round) // our byte, before this operation
  const there = followIndex(0, op === "sub-bytes" ? round - 1 : round) // our byte, after it
  const ours = (before: Bytes, after: Bytes) => <p className="scr-our">Outlined: our byte, {hex(before[here])} → {hex(after[there])}.</p>
  let body: ReactNode

  if (op === "sub-bytes") {
    const { before, state } = step(op)
    const v = before[i]
    body = (
      <>
        <div className="scr-row">
          <StateGrid bytes={before} label="State before SubBytes" highlight={[i]} dim={[...Array(16).keys()].filter((k) => k !== i)} compact ring={here} />
          <Op>→</Op>
          <StateGrid bytes={state} label="State after SubBytes" highlight={[i]} dim={[...Array(16).keys()].filter((k) => k !== i)} compact ring={there} />
        </div>
        <p className="scr-calc mono">
          {hex(v)} → S-box (row {v >> 4}, col {v & 15}) → <b>{hex(SBOX[v])}</b>
        </p>
        {ours(before, state)}
      </>
    )
  } else if (op === "shift-rows") {
    const { before, state } = step(op)
    body = (
      <>
        <div className="scr-shift">
          <StateGrid bytes={state} label="State after ShiftRows" moveFrom={SHIFT_FROM} ring={there} animKey={`${round}`} />
          <div className="scr-rows mono" aria-hidden>
            {[0, 1, 2, 3].map((k) => <span key={k} style={{ top: `${((24 + 50 * k) / 190) * 100}%` }}>← {k}</span>)}
          </div>
        </div>
        {ours(before, state)}
      </>
    )
  } else if (op === "mix-columns") {
    const { before, state } = step(op)
    const cells = [0, 1, 2, 3].map((k) => 4 * col + k)
    const dim = [...Array(16).keys()].filter((k) => !cells.includes(k))
    const a = before.slice(4 * col, 4 * col + 4), out = state.slice(4 * col, 4 * col + 4)
    body = (
      <>
        <div className="scr-row">
          <StateGrid bytes={before} label="State before MixColumns" highlight={cells} dim={dim} compact ring={here} />
          <Op>→</Op>
          <StateGrid bytes={state} label="State after MixColumns" highlight={cells} dim={dim} compact ring={there} />
        </div>
        <div className="scr-mat mono" aria-label={`Column ${col}: ${a.map(hex).join(" ")} becomes ${out.map(hex).join(" ")}`}>
          <div className="scr-m">{MATRIX.map((m, y) => <div key={y}>{m.map((x, k) => <span key={k}>{x}</span>)}</div>)}</div>
          <Op>×</Op>
          <div className="scr-v">{a.map((b, k) => <span key={k}>{hex(b)}</span>)}</div>
          <Op>=</Op>
          <div className="scr-v out">{out.map((b, k) => <span key={k}>{hex(b)}</span>)}</div>
        </div>
        {ours(before, state)}
      </>
    )
  } else if (op === "add-round-key") {
    const { before, roundKey, state } = step(op)
    body = (
      <>
        <div className="scr-row">
          <StateGrid bytes={before} label="State" compact ring={here} />
          <Op>⊕</Op>
          <StateGrid bytes={roundKey!} label={`Round key ${round}`} tone="key" compact />
          <Op>=</Op>
          <StateGrid bytes={state} label="State after AddRoundKey" compact ring={there} />
        </div>
        {ours(before, state)}
      </>
    )
  } else {
    const prev = KEYS[round - 1], next = KEYS[round]
    const last = prev.slice(12), rot = [last[1], last[2], last[3], last[0]], sub = rot.map((b) => SBOX[b])
    let rcon = 1
    for (let k = 1; k < round; k++) rcon = xtime(rcon)
    const g = [sub[0] ^ rcon, sub[1], sub[2], sub[3]]
    const row = (label: string, v: number[], hot?: boolean) => (
      <div className={hot ? "is-hot" : undefined}><dt>{label}</dt><dd className="mono">{v.map(hex).join("")}</dd></div>
    )
    body = (
      <>
        <dl className="scr-kx">
          {row(`w[${4 * round - 1}]`, last)}
          {row("RotWord", rot)}
          {row("SubWord", sub)}
          {row(`⊕ Rcon ${hex(rcon)}000000 = g`, g)}
          {row(`w[${4 * round - 4}]`, prev.slice(0, 4))}
          {row(`w[${4 * round}] = w[${4 * round - 4}] ⊕ g`, next.slice(0, 4), true)}
        </dl>
        <ol className="scr-keys mono" aria-label="All 11 round keys">
          {KEYS.map((k, n) => <li key={n} className={n === round ? "is-hot" : undefined}><span>K{n}</span>{words(k)}</li>)}
        </ol>
      </>
    )
  }

  return (
    <figure className="scr-f" role="group" aria-label={title}>
      <figcaption>{title}</figcaption>
      {body}
    </figure>
  )
}

/** Scrolly with the AES figure. Use with <ScrollyStep show="shift-rows/1">. */
export function AesScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={AesFigure}>{children}</Scrolly>
}
