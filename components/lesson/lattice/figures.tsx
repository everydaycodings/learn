// The running example drawn as numbers: used by the level 2 scrolly and the level 3 stepper. Everything comes from lib/lattice.ts.
import type { ReactNode } from "react"
import { BUDGET, HALF, KEY_BITS, SECRET, bitsToByte, decrypt, dot, encrypt, errors, hex2, makeB, pick, share, wrongCount } from "@/lib/lattice"
import { A } from "./data"
import { Clock } from "./clock"
import "./lattice.css"

const E = errors(1)
const B = makeB(A, SECRET, E)
const MASK = 0b00101101 // rows 0, 2, 3, 5
const ROWS = pick(MASK)
const ENC = encrypt(A, B, 1, MASK)
const DEC = decrypt(ENC.u, ENC.v, SECRET)
const SH = share()
const sign = (n: number) => (n > 0 ? `+${n}` : String(n))
const nums = (xs: number[]) => xs.join(" ")

export type Kind = "secret" | "public" | "encrypt" | "decrypt" | "share" | "noise"

function Table({ head, rows, hot }: { head: string[]; rows: ReactNode[][]; hot?: number[] }) {
  return (
    <table className="lt-mini">
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className={hot?.includes(i) ? "is-hot" : undefined}>{r.map((c, j) => <td key={j} className="mono">{c}</td>)}</tr>)}</tbody>
    </table>
  )
}

export function LwView({ kind }: { kind: Kind }) {
  if (kind === "secret")
    return (
      <div className="lt-view">
        <p className="lt-line">Secret <b className="mono lt-key">s = {nums(SECRET)}</b></p>
        <Table head={["row", "public numbers"]} rows={A.slice(0, 4).map((r, i) => [i, nums(r)])} />
        <p className="u-cap">Clock of 97. Four numbers in the secret, eight rows in the public matrix (four shown).</p>
      </div>
    )
  if (kind === "public")
    return (
      <div className="lt-view">
        <Table
          head={["row", "row·s", "error", "b"]}
          rows={A.slice(0, 8).map((r, i) => [i, dot(r, SECRET), sign(E[i]), <b key="b" className="lt-ans">{B[i]}</b>])}
        />
        <p className="u-cap">b is row·s plus a small error, on the clock of 97. The eight b numbers are public.</p>
      </div>
    )
  if (kind === "encrypt")
    return (
      <div className="lt-view">
        <Table head={["row", "numbers", "b"]} rows={A.map((r, i) => [i, nums(r), B[i]])} hot={ROWS.flatMap((x, i) => (x ? [i] : []))} />
        <p className="lt-line">Add the marked rows (0, 2, 3, 5): <b className="mono lt-lock">u = {nums(ENC.u)}</b>, then b adds up to {(ENC.v - HALF + 97) % 97} and a 1 adds 48: <b className="mono lt-lock">v = {ENC.v}</b></p>
      </div>
    )
  if (kind === "decrypt")
    return (
      <div className="lt-view">
        <Clock bands hands={[{ at: HALF, label: "", tone: "ghost" }, { at: DEC.d, label: String(DEC.d) }]} err={[HALF, DEC.d]} label={`Clock of 97: v minus u·s leaves ${DEC.d}, which is ${DEC.dist} from 0, so the bit is ${DEC.bit}.`} />
        <p className="lt-line">v − u·s = {ENC.v} − {dot(ENC.u, SECRET)} = <b className="mono">{DEC.d}</b>. It is {DEC.dist} from 0, more than {BUDGET}, so the bit is <b>{DEC.bit}</b>.</p>
      </div>
    )
  if (kind === "share")
    return (
      <div className="lt-view">
        <Table
          head={["bit", "rows used", "v", "read"]}
          rows={KEY_BITS.map((b, k) => [b, pick(SH.masks[k]).join(""), SH.sealed[k].v, SH.got[k]])}
        />
        <p className="lt-line">Bob keeps <b className="mono">{hex2(bitsToByte(KEY_BITS))}</b>. Alice reads <b className="mono">{hex2(bitsToByte(SH.got))}</b>. Same key.</p>
      </div>
    )
  return (
    <div className="lt-view">
      <Table head={["error size", "wrong out of 512"]} rows={[1, 7, 8, 9].map((n) => [n, wrongCount(n)])} />
      <p className="u-cap">Errors add up. Once they can pass a quarter turn ({BUDGET}), some messages break.</p>
    </div>
  )
}
