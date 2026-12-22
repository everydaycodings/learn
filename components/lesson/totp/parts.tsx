import { toHex, timeStep, hotp, ALICE_KEY } from "@/lib/totp"
import "./tp.css"

export const hexCells = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0"))

export function Cells({ bytes, pick = [], last = -1, label }: { bytes: number[]; pick?: number[]; last?: number; label: string }) {
  return (
    <ul className="tp-cells" aria-label={label}>
      {hexCells(bytes).map((h, i) => (
        <li key={i} className={`${pick.includes(i) ? "is-pick" : ""} ${i === last ? "is-last" : ""}`}>{h}</li>
      ))}
    </ul>
  )
}

export function Code({ code, small = false, label }: { code: string; small?: boolean; label?: string }) {
  return (
    <ul className={`tp-code${small ? " tp-code--sm" : ""}`} aria-label={label ?? `Code ${code.split("").join(" ")}`}>
      {code.split("").map((d, i) => <li key={i}>{d}</li>)}
    </ul>
  )
}

/** The server's window around its step: which steps it accepts and which are already used. */
export function Window({ serverStep, window = 1, used = -1, phoneStep, span = 2 }: { serverStep: number; window?: number; used?: number; phoneStep?: number; span?: number }) {
  const items = []
  for (let s = serverStep - span; s <= serverStep + span; s++) {
    const inWin = Math.abs(s - serverStep) <= window
    items.push(
      <li key={s} className={`${inWin ? "is-in" : ""} ${s === serverStep ? "is-here" : ""} ${s <= used ? "is-used" : ""}`}>
        <span>{s === serverStep ? "now" : s < serverStep ? `now ${s - serverStep}` : `now +${s - serverStep}`}</span>
        <b>{hotp(ALICE_KEY, s)}</b>
        <span>{inWin ? (s <= used ? "in window, used" : "accepted") : "refused"}{phoneStep === s ? ", phone" : ""}</span>
      </li>,
    )
  }
  return <ul className="tp-steps" aria-label={`Codes the server accepts around step ${serverStep}`}>{items}</ul>
}

export { toHex, timeStep }
