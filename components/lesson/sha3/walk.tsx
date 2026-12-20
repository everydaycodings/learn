"use client"
// The five steps of one round on the real state for "abc", in a scrolly. Round 0 is shown, then the state after all 24.
import type { ReactNode } from "react"
import { RC, RHO, fromText, laneHex, popcount, roundSteps, toHex, trace, type Lanes } from "@/lib/sha3"
import { Scrolly } from "../scrolly"
import { Tiles } from "./tiles"
import "./sha3.css"

const T = trace(fromText("abc"), 136, 0x06, 32)
const B = T.blocks[0]
const R0 = roundSteps(B.absorbed, 0)
const ZERO = B.absorbed.map(() => 0n)
const changed = (a: Lanes, b: Lanes) => a.reduce((n, l, i) => n + popcount(l ^ b[i]), 0)
const FROM = (() => { const m = new Array<string>(25); for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) m[y + 5 * ((2 * x + 3 * y) % 5)] = `${x},${y}`; return m })()
const COLS = [0, 1, 2, 3, 4].map((x) => B.absorbed[x] ^ B.absorbed[x + 5] ^ B.absorbed[x + 10] ^ B.absorbed[x + 15] ^ B.absorbed[x + 20])
// one row and bit position where chi has something to do: the first with a 1 among its five lanes
const CHI = (() => {
  for (let y = 0; y < 5; y++) for (let z = 0; z < 64; z++) {
    const row = [0, 1, 2, 3, 4].map((x) => Number((R0.pi[x + 5 * y] >> BigInt(z)) & 1n))
    if (row.some(Boolean) && row.filter(Boolean).length < 4) return { y, z, before: row, after: [0, 1, 2, 3, 4].map((x) => Number((R0.chi[x + 5 * y] >> BigInt(z)) & 1n)) }
  }
  return { y: 0, z: 0, before: [0, 0, 0, 0, 0], after: [0, 0, 0, 0, 0] }
})()

type Stage = { title: string; state: Lanes; prev: Lanes; labels?: (i: number) => string; extra: ReactNode; rate?: number; out?: number }
const STAGES: Record<string, Stage> = {
  state: { title: "After soaking in abc", state: B.absorbed, prev: ZERO, rate: 17, extra: <p className="u-cap">Blue bits are the ones the message and the padding set. Only lanes 0 and 16 have any, and all of them are in the blue-outlined part.</p> },
  theta: { title: "Round 0, step 1: theta", state: R0.theta, prev: B.absorbed, extra: <><p className="u-cap">Parity of each column (five lanes XORed), the values theta spreads:</p><p className="s3-hex mono">{COLS.map((c, x) => `C${x} ${laneHex(c)}`).map((t) => <span key={t} style={{ display: "block" }}>{t}</span>)}</p></> },
  rho: { title: "Round 0, step 2: rho", state: R0.rho, prev: R0.theta, labels: (i) => `↺${RHO[i]}`, extra: <p className="u-cap">Each tile says how many places its lane was turned (↺). A lane with turn 0 keeps its bits where they were.</p> },
  pi: { title: "Round 0, step 3: pi", state: R0.pi, prev: R0.rho, labels: (i) => `←${FROM[i]}`, extra: <p className="u-cap">Each tile says which place its lane came from (x,y). The bits inside every lane are unchanged. Only lanes moved.</p> },
  chi: { title: "Round 0, step 4: chi", state: R0.chi, prev: R0.pi, extra: <><p className="u-cap">One row of five lanes, looking at bit {CHI.z}, row {CHI.y}:</p><p className="s3-eq"><span>before <b className="mono">{CHI.before.join(" ")}</b></span><span>after <b className="mono">{CHI.after.join(" ")}</b></span></p></> },
  iota: { title: "Round 0, step 5: iota", state: R0.iota, prev: R0.chi, extra: <p className="s3-eq"><span>round constant 0 <b className="mono">{laneHex(RC[0])}</b></span><span>lane 0 before <b className="mono">{laneHex(R0.chi[0])}</b></span><span>lane 0 after <b className="mono">{laneHex(R0.iota[0])}</b></span></p> },
  rounds: { title: "After all 24 rounds", state: B.after, prev: B.absorbed, rate: 17, out: 4, extra: <><p className="u-cap">The digest is read from the four lanes with a thick outline, 32 bytes:</p><p className="s3-hex mono">{toHex(T.digest)}</p></> },
}

function Figure({ show }: { show: string; cycle: boolean }) {
  const s = STAGES[show]
  if (!s) return null
  const n = changed(s.state, s.prev)
  return (
    <div className="s3-fig">
      <h4>{s.title}</h4>
      <Tiles state={s.state} prev={show === "rounds" ? undefined : s.prev} rate={s.rate} outLanes={s.out} labels={s.labels} label={`${s.title}. State as 25 lanes of 64 bits; ${n} bits differ from the step before.`} />
      <p className="u-cap" role="status">{show === "rounds" ? `The state looks like noise: ${s.state.reduce((a, l) => a + popcount(l), 0)} of the 1600 bits are 1.` : `${n} of 1600 bits differ from the step before (blue).`}</p>
      {s.extra}
    </div>
  )
}

export const Sha3Scrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={Figure}>{children}</Scrolly>
