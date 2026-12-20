"use client"
// Rainbow table scrolly: a real table of 200 chains over the 10,000 four-digit PINs, stepped through with Carol's PIN.
// Every PIN and hash on screen comes from lib/salt.ts.
import { useMemo, type ReactNode } from "react"
import { RAINBOW_LEN, RAINBOW_STARTS, USERS, chain, fromHex, hashHex, lookup, rainbowTable, reduce, saltedHash, type Table } from "@/lib/salt"
import { Scrolly } from "../scrolly"
import "./salt.css"

let cache: Table | undefined
const table = () => (cache ??= rainbowTable())

const fmt = (n: number) => n.toLocaleString("en-US")
const short = (h: string) => `${h.slice(0, 8)}…`
const CAROL = USERS[2]
const START = "4200"

const Pin = ({ p, hot, gap }: { p: string; hot?: boolean; gap?: boolean }) => <span className={`mono sa-pin${hot ? " is-hot" : ""}${gap ? " is-gap" : ""}`}>{p}</span>

/** The PIN you reach by assuming the hash sat in column c, then walking to the last column. */
function walk(target: string, c: number): string {
  let p = reduce(target, c)
  for (let j = c + 1; j <= RAINBOW_LEN - 2; j++) p = reduce(hashHex(p), j)
  return p
}

function Fig({ label, cap, children }: { label: string; cap: ReactNode; children: ReactNode }) {
  return (
    <figure className="scr-f" role="group" aria-label={label}>
      <figcaption>{cap}</figcaption>
      <div className="sa-fig">{children}</div>
    </figure>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  const ch = useMemo(() => chain(START, RAINBOW_LEN), [])
  const target = useMemo(() => hashHex(CAROL.password), [])
  const hit = useMemo(() => lookup(table(), target), [target])
  const miss = useMemo(() => (show === "salt" ? lookup(table(), saltedHash(fromHex(CAROL.salt), CAROL.password)) : null), [show])
  const mid = RAINBOW_LEN / 2 - 1 // column where the chain passes Carol's PIN

  if (show === "table")
    return (
      <Fig label="A lookup table of every PIN" cap="The lookup table: one row for every PIN, 10,000 hashes in all.">
        <ul className="sa-steps">
          {["0000", "0001", "0002"].map((p) => <li key={p}><Pin p={p} /><span className="sa-arrow">hash</span><span className="mono">{short(hashHex(p))}</span></li>)}
          <li><Pin p="…" gap /></li>
          <li><Pin p="9999" /><span className="sa-arrow">hash</span><span className="mono">{short(hashHex("9999"))}</span></li>
        </ul>
        <p className="u-cap">Memory: {fmt(10000)} hashes of 32 bytes is {fmt(10000 * 32)} bytes. Lookup: one step.</p>
      </Fig>
    )

  if (show === "chain")
    return (
      <Fig label="One chain, step by step" cap={`One chain from ${START}: hash it, reduce the hash to a new PIN, repeat. Column numbers pick the reduction.`}>
        <ul className="sa-steps">
          {[0, 1, 2].map((c) => (
            <li key={c}><Pin p={ch[c]} /><span className="sa-arrow">hash {short(hashHex(ch[c]))}, reduce (column {c}) →</span></li>
          ))}
          <li><Pin p={ch[3]} /><span className="sa-arrow">and so on</span></li>
          <li><Pin p="…" gap /></li>
          <li><Pin p={ch[mid]} hot /><span className="sa-arrow">column {mid}: Carol&rsquo;s PIN</span></li>
          <li><Pin p="…" gap /></li>
          <li><Pin p={ch[RAINBOW_LEN - 1]} /><span className="sa-arrow">after {RAINBOW_LEN - 1} steps</span></li>
        </ul>
      </Fig>
    )

  if (show === "store") {
    const full = 10000 * 32, small = RAINBOW_STARTS.length * 8
    return (
      <Fig label="Keep only the two ends of each chain" cap="Keep only the first and last PIN of each chain. Everything between can be rebuilt.">
        <ul className="sa-steps">
          <li><Pin p={ch[0]} hot /><span className="sa-arrow">start (kept)</span></li>
          <li><Pin p={`${RAINBOW_LEN - 2} PINs`} gap /><span className="sa-arrow">thrown away</span></li>
          <li><Pin p={ch[RAINBOW_LEN - 1]} hot /><span className="sa-arrow">end (kept)</span></li>
        </ul>
        <div className="sa-bars" role="group" aria-label="Memory used">
          <div className="sa-bar"><span>Full table: {fmt(full)} bytes</span><i style={{ width: "100%" }} /></div>
          <div className="sa-bar"><span>{RAINBOW_STARTS.length} chains, two PINs each: {fmt(small)} bytes</span><i style={{ width: `${Math.max(1, Math.round((small / full) * 100))}%` }} /></div>
        </div>
      </Fig>
    )
  }

  if (show === "lookup") {
    const rows = [RAINBOW_LEN - 2, RAINBOW_LEN - 3].map((c) => ({ c, p: walk(target, c) }))
    const ends = table().ends
    return (
      <Fig label="Looking up a stolen hash" cap={<>Carol&rsquo;s stolen hash <span className="mono">{short(target)}</span>. Guess which column it sat in, and walk to the end.</>}>
        <div className="sa-walk">
          {rows.map(({ c, p }) => (
            <div key={c} className="sa-walk-row">
              <span>column {c}</span><Pin p={p} /><span className="u-cap">{ends.has(p) ? "an end, check it" : "no end"}</span>
            </div>
          ))}
          <div className="sa-walk-row"><span>…</span><Pin p="…" gap /><span /></div>
          <div className="sa-walk-row"><span>column {hit.col}</span><Pin p={walk(target, hit.col)} hot /><span className="u-cap">an end, of the chain from {hit.start}</span></div>
        </div>
        <p className="u-cap">Each wrong column costs more hashes than the one before it. This table has {fmt(ends.size)} different ends.</p>
      </Fig>
    )
  }

  if (show === "found")
    return (
      <Fig label="Rebuild the chain and find the PIN" cap={`The end matched the chain from ${hit.start}. Rebuild that chain until a hash equals Carol's.`}>
        <ul className="sa-steps">
          <li><Pin p={ch[0]} /><span className="sa-arrow">hash, reduce, repeat …</span></li>
          <li><Pin p={ch[mid]} hot /><span className="sa-arrow">its hash equals the stolen one</span></li>
        </ul>
        <div className="u-stats" role="group" aria-label="Cost of this lookup">
          <p><b className="num">{hit.pin}</b><span>Carol&rsquo;s PIN</span></p>
          <p><b className="num">{fmt(hit.hashes)}</b><span>hashes spent</span></p>
          <p><b className="num">{hit.falseAlarms}</b><span>false alarms</span></p>
        </div>
      </Fig>
    )

  // salt
  return (
    <Fig label="The same lookup on a salted hash" cap="Carol's hash again, this time with her salt in front.">
      <p className="u-cap">Stored: <span className="mono">{short(saltedHash(fromHex(CAROL.salt), CAROL.password))}</span> with salt <span className="mono sa-salt">{CAROL.salt.slice(0, 8)}…</span></p>
      <div className="u-stats" role="group" aria-label="Result of the lookup">
        <p><b className="num">{miss?.pin ?? "none"}</b><span>PIN found</span></p>
        <p><b className="num">{miss ? fmt(miss.hashes) : ""}</b><span>hashes spent for nothing</span></p>
      </div>
      <p className="u-cap">The table holds chains of unsalted hashes, so no chain can pass through this one.</p>
    </Fig>
  )
}

export const RainbowScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={Figure}>{children}</Scrolly>
