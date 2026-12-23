"use client"
// The Level 2 figure. `show` is one of hash, split, send, reply, compare, pad.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { bodyBytes, bucketCount, padRows, paddedLength, perBucket, REAL_CORPUS, sampleRows, sha1Hex, splitHash } from "@/lib/breach"
import { HashSplit, Reply } from "./parts"
import "./bp.css"

const PW = "password"
const HASH = sha1Hex(PW)
const { prefix: PREFIX, suffix: SUFFIX } = splitHash(HASH)
const ROWS = sampleRows(PREFIX)
const fmt = (n: number) => n.toLocaleString("en-US")

function Hash() {
  return (
    <figure className="scr-f bp-stack" role="group" aria-label="The password and its SHA-1 hash">
      <p className="bp-line"><span>password</span><span className="mono bp-secret">{PW}</span></p>
      <p className="bp-line"><span>SHA-1</span><span className="mono">{HASH}</span></p>
      <p className="u-cap">40 hex characters. Run it again and you get the same 40, which is what makes a lookup possible. Change one letter and all 40 change.</p>
    </figure>
  )
}
function Split() {
  return (
    <figure className="scr-f bp-stack" role="group" aria-label="The hash cut after the fifth character">
      <HashSplit hash={HASH} />
      <p className="u-cap">The prefix is one of {fmt(bucketCount(5))} possible values. The suffix is what is left.</p>
    </figure>
  )
}
function Send() {
  return (
    <figure className="scr-f bp-stack" role="group" aria-label="The request, and what the service has seen">
      <p className="bp-req mono">GET https://api.pwnedpasswords.com/range/{PREFIX}</p>
      <p className="bp-line"><span>service has seen</span><span className="mono">{PREFIX}</span></p>
      <p className="bp-line"><span>service has not</span><span>the password, the other 35 characters, or your name</span></p>
      <p className="u-cap">The request also carries your address, because the connection has to come back to you. It does not carry the password.</p>
    </figure>
  )
}
function ReplyFig({ found }: { found: boolean }) {
  return (
    <figure className="scr-f bp-stack" role="group" aria-label="The reply: one row for each hash that starts with the prefix">
      <Reply rows={ROWS} mine={found ? SUFFIX : undefined} label={`Rows returned for ${PREFIX}`} />
      <p className="u-cap">{found ? `Your suffix is one row, with a count of ${fmt(ROWS.find((r) => r.suffix === SUFFIX)!.count)}. The count is how many times the password was seen. Here, seen at least once means refuse.` : `${ROWS.length} rows in this sample. A real reply holds hundreds, one for every hash in the service that starts with ${PREFIX}.`}</p>
    </figure>
  )
}
function Pad() {
  const a = padRows(ROWS, "q1")
  const b = padRows(ROWS, "q2")
  const rows: [string, number, number][] = [["Without padding", ROWS.length, bodyBytes(ROWS)], ["With padding, first ask", paddedLength("q1"), bodyBytes(a)], ["With padding, second ask", paddedLength("q2"), bodyBytes(b)]]
  return (
    <figure className="scr-f bp-stack" role="group" aria-label="Reply sizes with and without padding">
      <div className="bp-scroll">
        <table className="bp-tbl">
          <caption>The same question, three replies</caption>
          <thead><tr><th scope="col">Reply</th><th scope="col" className="num">Rows</th><th scope="col" className="num">Bytes</th></tr></thead>
          <tbody>{rows.map(([n, r, bytes]) => <tr key={n}><th scope="row">{n}</th><td className="num">{fmt(r)}</td><td className="num">{fmt(bytes)}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="u-cap">Padding rows have a count of 0 and are thrown away. The real rows are the same {ROWS.length} each time. Only the length changes, and it changes at random.</p>
    </figure>
  )
}
function Crowd() {
  return (
    <figure className="scr-f bp-stack" role="group" aria-label="How many hashes share a prefix">
      <p className="bp-line"><span>prefixes</span><span className="mono">16^5 = {fmt(bucketCount(5))}</span></p>
      <p className="bp-line"><span>if 800 million</span><span>about {perBucket(REAL_CORPUS, 5).toFixed(1)} hashes in each</span></p>
      <p className="u-cap">800 million is a round number for this page. The real count changes as passwords are added.</p>
    </figure>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  switch (show) {
    case "split": return <Split />
    case "send": return <Send />
    case "reply": return <ReplyFig found={false} />
    case "compare": return <ReplyFig found />
    case "crowd": return <Crowd />
    case "pad": return <Pad />
    default: return <Hash />
  }
}
export const BreachScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={Figure}>{children}</Scrolly>
