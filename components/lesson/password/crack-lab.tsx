"use client"
// Break-it lab: really crack the four users of the salting lesson, using the browser's own PBKDF2-HMAC-SHA-256, at a cost the reader picks.
// Work is done in slices of about 12 ms so the page stays responsive, and Stop ends it. Hashes are real: nothing here is a model except the final projection.
import { useEffect, useId, useRef, useState } from "react"
import { GUESSES, USERS, fromHex, guessNumber } from "@/lib/password"
import "./pw.css"

const fmt = (n: number) => Math.round(n).toLocaleString("en-US")
const COSTS = [1, 10, 100, 1000, 10_000, 100_000, 600_000]
const enc = new TextEncoder()
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("")
const nice = (s: number) => (s < 1 ? "under a second" : s < 120 ? `${Math.round(s)} seconds` : s < 7200 ? `${Math.round(s / 60)} minutes` : s < 172800 ? `${Math.round(s / 3600)} hours` : `${Math.round(s / 86400)} days`)

async function derive(guess: string, salt: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(guess), "PBKDF2", false, ["deriveBits"])
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new Uint8Array(fromHex(salt)), iterations }, key, 256))
}

type Found = Record<string, { guess: string; at: number }>

export function CrackLab() {
  const uid = useId()
  const [iters, setIters] = useState(1)
  const [running, setRunning] = useState(false)
  const [tried, setTried] = useState(0)
  const [hashes, setHashes] = useState(0)
  const [secs, setSecs] = useState(0)
  const [found, setFound] = useState<Found>({})
  const [note, setNote] = useState("")
  const stop = useRef(false)
  const supported = typeof crypto !== "undefined" && !!crypto.subtle

  useEffect(() => () => { stop.current = true }, [])

  async function start() {
    stop.current = false
    setRunning(true); setTried(0); setHashes(0); setSecs(0); setFound({}); setNote("Making the stolen table: one hash for each user.")
    const t0 = performance.now()
    const targets = await Promise.all(USERS.map((u) => derive(u.password, u.salt, iters)))
    const left = new Set(USERS.map((_, i) => i))
    const got: Found = {}
    let n = 0, h = USERS.length, g = 0
    let sliceEnd = performance.now() + 12
    while (g < GUESSES.length && left.size && !stop.current) {
      for (const i of [...left]) {
        if ((await derive(GUESSES[g], USERS[i].salt, iters)) === targets[i]) {
          left.delete(i)
          got[USERS[i].name] = { guess: GUESSES[g], at: g + 1 }
          setFound({ ...got })
        }
        h++
      }
      g++; n++
      if (performance.now() > sliceEnd) {
        setTried(n); setHashes(h); setSecs((performance.now() - t0) / 1000)
        setNote("")
        await new Promise((r) => setTimeout(r, 0))
        sliceEnd = performance.now() + 12
      }
    }
    setTried(n); setHashes(h); setSecs((performance.now() - t0) / 1000)
    setRunning(false)
    setNote(!left.size ? "All four users cracked." : stop.current ? "Stopped." : "The guess list is used up.")
  }

  const rate = secs > 0 ? hashes / secs : 0
  const total = GUESSES.length * USERS.length
  const projected = rate > 0 ? total / rate : 0
  const done = Object.keys(found).length

  return (
    <section className="pw-crack u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Crack the four users with real PBKDF2 hashes</p>
      <div className="pw-crack-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-it`}>PBKDF2 iterations the site uses</label>
          <select id={`${uid}-it`} value={iters} onChange={(e) => setIters(+e.target.value)} disabled={running}>
            {COSTS.map((c) => <option key={c} value={c}>{fmt(c)}{c === 1 ? " (one HMAC, almost a plain hash)" : c === 600_000 ? " (OWASP today)" : ""}</option>)}
          </select>
        </div>
        <div className="pw-crack-btns">
          <button type="button" className="u-btn" onClick={start} disabled={running || !supported}>{running ? "Cracking…" : done || tried ? "Start again" : "Start cracking"}</button>
          <button type="button" className="u-btn-quiet" onClick={() => { stop.current = true }} disabled={!running}>Stop</button>
        </div>
      </div>
      {!supported && <p className="u-err" role="alert">This browser has no Web Crypto here, which needs a secure page (https or localhost). The lab cannot run.</p>}

      <div className="pw-scroll">
        <table className="pw-tbl">
          <caption>The four users, each with their own salt. The guess list has {fmt(GUESSES.length)} entries.</caption>
          <thead><tr><th scope="col">User</th><th scope="col">Position in the list</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {USERS.map((u) => {
              const f = found[u.name]
              return (
                <tr key={u.name} className={f ? "is-hit" : undefined}>
                  <td className="pw-name">{u.name}</td>
                  <td className="is-num">guess {fmt(guessNumber(u.password))}</td>
                  <td>{f ? `cracked: ${f.guess}` : running ? "searching…" : "not found yet"}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <span className="pw-meter" aria-hidden><i style={{ width: `${Math.min(100, (tried / GUESSES.length) * 100)}%` }} /></span>
      <div className="u-stats" role="group" aria-label="The attack so far">
        <p><b className="num">{fmt(hashes)}</b><span>hashes computed, {fmt(tried)} guesses tried</span></p>
        <p><b className="num">{secs.toFixed(1)} s</b><span>elapsed</span></p>
        <p><b className="num">{rate ? fmt(rate) : "0"}</b><span>hashes a second in this browser</span></p>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {note || (tried ? `${done} of 4 cracked after ${fmt(tried)} guesses.` : "Press Start cracking. Dave and Alice fall first.")}
        {rate > 0 && done < 4 && ` Trying the whole list on all four users would need ${fmt(total)} hashes, about ${nice(projected)} at this speed.`}
      </p>
    </section>
  )
}
