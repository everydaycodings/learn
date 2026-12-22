"use client"
// Figures and labs built on lib/oracle.ts: the padding rule, the replies of three servers, the cost in numbers, and a lab to compare servers.
import { useState } from "react"
import { DAMAGE, GUESSES_PER_BYTE, SERVERS, checkPadding, failureReplies, fromText, open, padLength, seal, table, validChance, worstCase, type ServerId, type Step } from "@/lib/oracle"
import "./oracle.css"

const nb = (n: number) => n.toLocaleString("en-US")

export function RepliesTable() {
  const rows = table()
  return (
    <div className="oracle-scroll">
      <table className="oracle-tbl">
        <caption>What each server says to the same damaged messages</caption>
        <thead>
          <tr><th scope="col">Damage</th>{SERVERS.map((s) => <th key={s.id} scope="col">{s.name}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.damage.id}>
              <th scope="row">{r.damage.label}</th>
              {r.replies.map((x, i) => <td key={i} className={x.reply === "ok" ? "" : "is-bad"}>{x.reply}</td>)}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row">Different failure replies</th>{SERVERS.map((s) => <td key={s.id} className="num">{failureReplies(s.id).length}</td>)}</tr>
        </tfoot>
      </table>
    </div>
  )
}

export function CostFigure() {
  return (
    <div className="u-stats" role="group" aria-label="The cost in numbers">
      <p><b className="num">{GUESSES_PER_BYTE}</b><span>guesses at most to learn one byte</span></p>
      <p><b className="num">{nb(worstCase(1))}</b><span>at most for a block of 16 bytes</span></p>
      <p><b className="num">1 in {Math.round(1 / validChance())}</b><span>random blocks happen to look like valid padding</span></p>
    </div>
  )
}

/** Type a message; see which bytes padding adds. */
export function PaddingLab() {
  const [text, setText] = useState("PAY 100 TO BOB")
  const msg = Array.from(text)
  const bytes = fromText(text)
  const n = padLength(bytes.length)
  const total = bytes.length + n
  const shown = [...msg.map((ch) => ({ t: ch, pad: false })), ...Array.from({ length: n }, () => ({ t: String(n), pad: true }))]
  return (
    <div className="u-panel oracle-lab">
      <div className="oracle-ctl">
        <label className="u-field">
          <span>A message, up to 30 letters</span>
          <input type="text" value={text} maxLength={30} onChange={(e) => setText(e.target.value.replace(/[^\x20-\x7e]/g, ""))} />
        </label>
      </div>
      <div className="oracle-pads" aria-hidden>
        {shown.map((c, i) => <span key={i} className={`oracle-cell mono${c.pad ? " oracle-cell--pad" : ""}`}>{c.t === " " ? "\u00a0" : c.t}</span>)}
      </div>
      <p className="u-why" role="status">
        {bytes.length} {bytes.length === 1 ? "byte" : "bytes"} of message, so {n} {n === 1 ? "byte" : "bytes"} of padding, each with the value {n}. Together that is {total} bytes, {total / 16} {total / 16 === 1 ? "block" : "blocks"} of 16. The outlined cells are the padding.
      </p>
    </div>
  )
}

const ENDINGS: { tail: number[]; note: string }[] = [
  { tail: [66, 2, 2], note: "" }, { tail: [66, 79, 1], note: "" }, { tail: Array(16).fill(16), note: "" },
  { tail: [66, 3, 2], note: "" }, { tail: [66, 79, 0], note: "" }, { tail: [66, 79, 17], note: "" },
]
export function EndingsTable() {
  return (
    <div className="oracle-scroll">
      <table className="oracle-tbl">
        <caption>How a receiver judges the end of a decrypted block. Shown: the last bytes, as numbers.</caption>
        <thead><tr><th scope="col">Last bytes</th><th scope="col">Valid padding?</th><th scope="col">Why</th></tr></thead>
        <tbody>
          {ENDINGS.map((e, i) => {
            const full = e.tail.length === 16 ? e.tail : [...Array(16 - e.tail.length).fill(65), ...e.tail]
            const r = checkPadding(full)
            return (
              <tr key={i}>
                <td className="mono">{e.tail.length === 16 ? "16 sixteens" : e.tail.join(" ")}</td>
                <td>{r.ok ? "yes" : "no"}</td>
                <td>{r.ok ? `${r.n} byte${r.n === 1 ? "" : "s"} of padding` : r.why}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const ORDER: Step[] = ["length", "tag", "decrypt", "unpad", "mac"]
const STEP_NAME: Record<Step, string> = { length: "check the length", tag: "check the tag", decrypt: "decrypt", unpad: "check the padding", mac: "check the MAC inside" }

/** Pick a server and a damaged message: what does it say, and what work did it do first? */
export function ServerLab() {
  const [server, setServer] = useState<ServerId>("split")
  const [damage, setDamage] = useState("before-last")
  const d = DAMAGE.find((x) => x.id === damage)!
  const r = open(server, d.edit(seal(server)))
  const fails = failureReplies(server)
  const s = SERVERS.find((x) => x.id === server)!
  const ran = r.steps
  const used = server === "etm" ? ORDER.filter((x) => x !== "mac") : ORDER.filter((x) => x !== "tag")
  return (
    <div className="u-panel oracle-lab">
      <div className="oracle-ctl">
        <label className="u-field">
          <span>Server</span>
          <select value={server} onChange={(e) => setServer(e.target.value as ServerId)}>
            {SERVERS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label className="u-field">
          <span>Damaged message</span>
          <select value={damage} onChange={(e) => setDamage(e.target.value)}>
            {DAMAGE.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
      </div>
      <p className="u-cap">{s.blurb}</p>
      <p className="oracle-reply" role="status">Reply: <b>{r.reply}</b></p>
      <ul className="oracle-steps" aria-label="Work done before replying">
        {used.map((x) => <li key={x} className={ran.includes(x) ? "is-on" : "is-skip"}>{STEP_NAME[x]}{ran.includes(x) ? "" : " (not reached)"}</li>)}
      </ul>
      <p className="u-verdict">
        Over the five damaged messages this server gave {fails.length} different failure {fails.length === 1 ? "reply" : "replies"}: {fails.map((f) => `\u201c${f}\u201d`).join(", ")}.
        {server === "split" && " The wording alone tells the sender which check failed."}
        {server === "same" && " The wording is the same, but the work done before it is not. A sender who can time the reply may still tell them apart: the next lesson."}
        {server === "etm" && " Every damaged message stops at the tag check, so nothing is decrypted and nothing differs."}
      </p>
    </div>
  )
}
