"use client"
// "Try to break it": factor n by trial division, recover the private key, and watch the work grow with the size of n.
import { useId, useMemo, useState } from "react"
import { EXAMPLE, bigPrimeBelow, crack, decryptWord, encryptWord, isPrime, makeKeys } from "@/lib/rsa"
import "./rs.css"

type Try = { digits: number; n: number; steps: number; ms: number }

// The two primes for a size: the largest primes below 10^digits. The hardest n of that size for trial division.
const primesFor = (digits: number) => {
  const p = bigPrimeBelow(digits)
  let q = p - 1
  while (!isPrime(q)) q--
  return [q, p] as const
}
const fmt = (n: number) => n.toLocaleString("en-US")

export function RsaBreakIt() {
  const uid = useId()
  const [digits, setDigits] = useState(3)
  const [tries, setTries] = useState<Try[]>([])
  const [q, p] = useMemo(() => primesFor(digits), [digits])
  const n = p * q
  const keys = useMemo(() => makeKeys(q, p), [q, p])
  const cipher = useMemo(() => (keys ? encryptWord(EXAMPLE.word, keys.n, keys.e) : []), [keys])
  const last = tries.find((t) => t.digits === digits)
  const cracked = useMemo(() => (last ? crack(n) : null), [last, n])

  function run() {
    const t0 = performance.now()
    const c = crack(n)
    const ms = performance.now() - t0
    setTries((all) => [...all.filter((t) => t.digits !== digits), { digits, n, steps: c?.steps ?? 0, ms }].sort((a, b) => a.digits - b.digits))
  }
  const max = Math.max(1, ...tries.map((t) => t.steps))
  const sorted = tries
  const ratio = sorted.length > 1 ? sorted[sorted.length - 1].steps / sorted[sorted.length - 2].steps : null

  return (
    <section className="rs-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Try to break it: factor n</p>
      <div className="rs-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-d`}>Digits in each prime: {digits}</label>
          <input id={`${uid}-d`} className="u-range" type="range" min={1} max={7} value={digits} onChange={(e) => setDigits(+e.target.value)} aria-valuetext={`${digits} digit primes`} />
        </div>
        <button type="button" className="u-btn" onClick={run}>Factor n</button>
      </div>
      <p className="rs-eq">Public key: n = <b>{fmt(n)}</b> ({String(n).length} digits), e = {keys?.e}. Eve sees only these.</p>
      <p className="rs-eq">Locked word: <span className="num">{cipher.join(" ")}</span></p>
      {last && cracked ? (
        <>
          <div className="u-stats rs-stats" role="group" aria-label="The result">
            <p><b className="num">{fmt(last.steps)}</b><span>divisions tried</span></p>
            <p><b className="num">{last.ms < 1 ? "under 1" : Math.round(last.ms)} ms</b><span>time on this device</span></p>
            <p><b className="num">{cracked.keys.d}</b><span>private d, from p = {cracked.q > cracked.p ? cracked.p : cracked.q} and q = {cracked.q > cracked.p ? cracked.q : cracked.p}</span></p>
          </div>
          <p className="u-verdict" role="status" aria-live="polite">
            Eve found the factors, worked out d = {cracked.keys.d} and read the message: {decryptWord(cipher, n, cracked.keys.d)}.
            {ratio ? ` Compared with the previous size you tried, the work grew ${ratio < 1 ? "by a factor of " : "about "}${ratio >= 1 ? ratio.toFixed(0) : (1 / ratio).toFixed(0)} times.` : ""}
          </p>
        </>
      ) : (
        <p className="u-verdict" role="status" aria-live="polite">Press Factor n to try every divisor from 2 upward.</p>
      )}
      {tries.length > 0 && (
        <ul className="rs-log" aria-label="Divisions tried for each size">
          {tries.map((t) => (
            <li key={t.digits}><span>{t.digits} digits</span><i aria-hidden style={{ width: `${Math.max(1, (Math.log10(t.steps + 1) / Math.log10(max + 1)) * 100)}%` }} /><span>{fmt(t.steps)}</span></li>
          ))}
        </ul>
      )}
      <p className="u-cap">The bars use a log scale: each extra digit in the primes makes the work about 10 times bigger. A real 2048-bit key has primes of about 309 digits. This method would need more than 10<sup>307</sup> divisions, which is a 1 followed by 307 zeros, and faster factoring methods known today still cannot reach it.</p>
    </section>
  )
}
