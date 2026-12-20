"use client"
// The reader plays the attacker on the leaked table, with salt off and on, and counts the hashes needed.
// Every hash shown is computed here by lib/salt.ts; the totals follow attackCost, which the lib check ties to a real run.
import { useId, useState } from "react"
import { GUESSES, USERS, attackCost, fromHex, guessNumber, saltedHash } from "@/lib/salt"
import "./salt.css"

const N = GUESSES.length
const short = (h: string) => `${h.slice(0, 12)}…`
const fmt = (n: number) => n.toLocaleString("en-US")
const SITES = [4, 1000, 1_000_000]

export function Attacker() {
  const uid = useId()
  const [salted, setSalted] = useState(false)
  const [g, setG] = useState(0) // guesses tried so far
  const [site, setSite] = useState(4)
  const [own, setOwn] = useState("")

  const stored = USERS.map((u) => saltedHash(salted ? fromHex(u.salt) : [], u.password))
  const cracked = USERS.map((u) => guessNumber(u.password) <= g)
  const nCracked = cracked.filter(Boolean).length
  const hashes = attackCost(g, USERS.length, salted)
  const last = g > 0 ? GUESSES[g - 1] : null
  const lastHashes = last === null ? [] : salted ? USERS.map((u) => saltedHash(fromHex(u.salt), last)) : [saltedHash([], last)]
  const ownHashes = own ? (salted ? USERS.map((u) => saltedHash(fromHex(u.salt), own)) : [saltedHash([], own)]) : []
  const ownHits = ownHashes.length ? USERS.flatMap((u, i) => (stored[i] === (salted ? ownHashes[i] : ownHashes[0]) ? [u.name] : [])) : []

  const verdict =
    g === 0 ? "Nothing tried yet. Move the slider, or press All guesses."
    : g < N ? `${fmt(g)} guesses cost ${fmt(hashes)} hashes and cracked ${nCracked} of 4 users.`
    : salted ? `All ${fmt(N)} guesses cost ${fmt(hashes)} hashes: every guess was hashed again for each user. All 4 users cracked, at four times the work.`
    : `All ${fmt(N)} guesses cost ${fmt(hashes)} hashes: each guess was hashed once and compared with every row. All 4 users cracked.`

  return (
    <section className="sa-att u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Play the attacker on the stolen table</p>
      <div className="sa-att-ctl">
        <label className="u-toggle">
          <input type="checkbox" checked={salted} onChange={(e) => setSalted(e.target.checked)} />
          The users have a salt
        </label>
        <div className="u-field">
          <label htmlFor={`${uid}-site`}>Users in the table</label>
          <select id={`${uid}-site`} value={site} onChange={(e) => setSite(+e.target.value)}>
            {SITES.map((s) => <option key={s} value={s}>{fmt(s)}</option>)}
          </select>
        </div>
      </div>

      <div className="sa-att-slider">
        <label htmlFor={`${uid}-g`}>Guesses tried: {fmt(g)} of {fmt(N)}</label>
        <input id={`${uid}-g`} className="u-range" type="range" min={0} max={N} value={g} onChange={(e) => setG(+e.target.value)} aria-valuetext={`${fmt(g)} guesses tried`} />
        <div className="sa-att-quick">
          <button type="button" className="u-btn-quiet" onClick={() => setG(24)}>The 24 common passwords</button>
          <button type="button" className="u-btn" onClick={() => setG(N)}>All guesses</button>
          <button type="button" className="u-btn-quiet" onClick={() => setG(0)} disabled={g === 0}>Start over</button>
        </div>
      </div>

      <div className="sa-scroll">
        <table className="sa-tbl">
          <caption>The stolen table</caption>
          <thead><tr><th scope="col">User</th>{salted && <th scope="col">Salt</th>}<th scope="col">Stored hash</th><th scope="col">Attacker has</th></tr></thead>
          <tbody>
            {USERS.map((u, i) => {
              const same = !salted && stored.filter((h) => h === stored[i]).length > 1
              return (
                <tr key={u.name}>
                  <td className="sa-name">{u.name}</td>
                  {salted && <td className="mono sa-salt">{u.salt.slice(0, 8)}…</td>}
                  <td><span className={`mono sa-hash${same ? " is-same" : ""}`}>{short(stored[i])}</span>{same && <span className="sa-tag">same</span>}</td>
                  <td className={`sa-state${cracked[i] ? " is-hit" : ""}`}>{cracked[i] ? `cracked: ${u.password} (guess ${fmt(guessNumber(u.password))})` : "not yet"}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="u-stats" role="group" aria-label="The attacker's work">
        <p><b className="num">{fmt(hashes)}</b><span>hashes computed</span></p>
        <p><b className="num">{nCracked} of 4</b><span>users cracked</span></p>
        <p><b className="num">{fmt(attackCost(N, site, salted))}</b><span>hashes for every guess against {fmt(site)} users</span></p>
      </div>

      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>

      {last !== null && (
        <p className="sa-guess">
          Guess {fmt(g)} is <span className="mono">{last}</span>.
          {salted
            ? <> It has to be hashed with each user&rsquo;s salt, four hashes: <span className="mono">{lastHashes.map(short).join("  ")}</span></>
            : <> One hash serves every row: <span className="mono">{short(lastHashes[0])}</span></>}
        </p>
      )}

      <div className="u-field">
        <label htmlFor={`${uid}-own`}>Or try one guess of your own</label>
        <input id={`${uid}-own`} className="mono" value={own} onChange={(e) => setOwn(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      {own && (
        <p className="sa-guess" role="status" aria-live="polite">
          {salted ? `Hashed ${USERS.length} times, once per salt.` : "Hashed once."}{" "}
          {ownHits.length ? <>It matches <b>{ownHits.join(" and ")}</b>.</> : "It matches nobody."}
        </p>
      )}
    </section>
  )
}
