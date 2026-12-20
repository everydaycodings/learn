"use client"
// Labs. StepLab: leave steps out of Keccak-f and measure. HiddenByte: break the tiny sponge by finding what its capacity hides.
import { useId, useMemo, useState } from "react"
import { STEPS, fromText, isAffine, isRotationSymmetric, keccakF, spread, toHex, toyHash, toyStir, toyState, zeroState, type StepName } from "@/lib/sha3"
import "./sha3.css"

const NAMES: Record<StepName, string> = { theta: "theta", rho: "rho", pi: "pi", chi: "chi", iota: "iota" }
const SHOW = [1, 2, 3, 6, 12, 24]
const h2 = (n: number) => n.toString(16).padStart(2, "0")
const h4 = (n: number) => n.toString(16).padStart(4, "0")

export function StepLab() {
  const [skip, setSkip] = useState<StepName[]>([])
  const r = useMemo(() => {
    const f0 = keccakF(zeroState(), skip)
    return { curve: spread(skip), affine: isAffine(skip), sym: isRotationSymmetric(skip), zero: f0.every((l) => l === 0n) }
  }, [skip])
  const toggle = (n: StepName) => setSkip((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]))
  const full = r.curve[23]
  return (
    <figure className="s3-lab u-panel" aria-label="Leave steps out of the permutation and measure what breaks">
      <fieldset>
        <legend>Steps to leave out (tick to remove)</legend>
        {STEPS.map((n) => (
          <label key={n} className="u-toggle"><input type="checkbox" checked={skip.includes(n)} onChange={() => toggle(n)} /> {NAMES[n]}</label>
        ))}
      </fieldset>
      <p className="u-cap">Flip one input bit, run the rounds, and count the bits out of 1,600 that differ. Averages over 24 fixed random states.</p>
      <div className="s3-curve" role="group" aria-label="Bits changed after chosen rounds">
        {SHOW.map((k) => <p key={k}><b>{r.curve[k - 1]}</b><span>after round {k}</span></p>)}
      </div>
      <ul className="s3-facts">
        <li><span>Only XORs and constants left (no AND)? Then it is linear, up to a constant.</span><b>{r.affine ? "yes" : "no"}</b></li>
        <li><span>Does the all-zero state stay all zero?</span><b>{r.zero ? "yes" : "no"}</b></li>
        <li><span>Does turning every lane one bit give the same as turning the answer?</span><b>{r.sym ? "yes (symmetric)" : "no"}</b></li>
      </ul>
      <p className="u-verdict" role="status">
        {skip.length === 0 ? `All five steps: about ${full} of 1,600 bits differ at the end, and the permutation is not linear, not symmetric and does not map zero to zero.`
          : `Without ${skip.join(" and ")}: ${full >= 760 ? "the change does reach about half the state after 24 rounds" : `only about ${full} of 1,600 bits differ after 24 rounds`}${r.affine ? ", and the whole thing is linear, so it can be solved like a sum" : ""}${r.zero ? ", and the all-zero state is a fixed point" : ""}${r.sym ? ", and every round is symmetric" : ""}.`}
      </p>
    </figure>
  )
}

type Hit = { n: number; a: number; b: number; cap: number }
/** Messages 0, 1, 2 ... of one byte each until two leave the same hidden byte. */
function findPair(start: number): Hit {
  const seen = new Map<number, number>()
  for (let k = 0; k < 256; k++) {
    const a = (start + k) & 255, s = toyStir(a << 8), cap = s & 255
    if (seen.has(cap)) return { n: k + 1, a: seen.get(cap)!, b: a, cap }
    seen.set(cap, a)
  }
  throw new Error("unreachable: 256 messages and only 256 hidden values would still repeat at the 257th")
}

export function HiddenByte() {
  const uid = useId()
  const [start, setStart] = useState(0)
  const hit = useMemo(() => findPair(Math.max(0, Math.min(255, Math.floor(start) || 0))), [start])
  const pair = useMemo(() => {
    const sa = toyStir(hit.a << 8), sb = toyStir(hit.b << 8)
    const fix = (sa >> 8) ^ (sb >> 8) // the extra byte that makes the two rate parts equal again
    const m1 = [hit.a, 0], m2 = [hit.b, fix]
    return { m1, m2, d1: toHex(toyHash(m1)), d2: toHex(toyHash(m2)) }
  }, [hit])

  const [secret, setSecret] = useState("key")
  const [msg, setMsg] = useState("pay=5")
  const [ext, setExt] = useState("&pay=9")
  const ex = useMemo(() => {
    const sb = fromText(secret), mb = fromText(msg), eb = fromText(ext)
    const tag = toyHash([...sb, ...mb]) // what the attacker is shown
    const cands: number[] = []
    for (let g = 0; g < 256; g++) {
      let s = (tag[0] << 8) | g
      s = toyStir(s)
      if (s >> 8 !== tag[1]) continue
      s = toyStir(s)
      if (s >> 8 === tag[2]) cands.push((tag[0] << 8) | g)
    }
    const forge = (s: number) => { for (const b of [...eb, 0x81]) s = toyStir(s ^ (b << 8)); const out = [s >> 8]; s = toyStir(s); out.push(s >> 8); s = toyStir(s); out.push(s >> 8); return out }
    const real = toyHash([...sb, ...mb, 0x81, ...eb])
    const forged = cands.map(forge)
    return { tag, cands, forged, real, ok: forged.some((f) => toHex(f) === toHex(real)), state: toyState([...sb, ...mb]) }
  }, [secret, msg, ext])

  return (
    <figure className="s3-lab u-panel" aria-label="Break the tiny sponge">
      <h4>1. Two messages that leave the same hidden byte</h4>
      <p className="u-cap">Each one-byte message is soaked and stirred. The lab keeps the hidden (capacity) byte of each result, and stops when one repeats.</p>
      <div className="u-field">
        <label htmlFor={`${uid}-s`}>First message byte to try (0 to 255)</label>
        <input id={`${uid}-s`} type="number" min={0} max={255} value={start} onChange={(e) => setStart(Number(e.target.value))} />
      </div>
      <div role="status" className="s3-fig">
        <ul className="s3-kv">
          <li><span>Messages tried</span><span><b>{hit.n}</b> (usually far fewer than 256)</span></li>
          <li><span>Repeat found</span><span className="mono">0x{h2(hit.a)} and 0x{h2(hit.b)} both leave hidden byte 0x{h2(hit.cap)}</span></li>
          <li><span>Message 1</span><span className="mono">{pair.m1.map(h2).join(" ")} gives {pair.d1}</span></li>
          <li><span>Message 2</span><span className="mono">{pair.m2.map(h2).join(" ")} gives {pair.d2}</span></li>
        </ul>
        <p className="u-verdict">{pair.d1 === pair.d2 ? "Two different messages, one fingerprint: a collision. The second byte of message 2 was chosen to make the visible halves equal as well." : "These two did not collide."}</p>
      </div>
      <hr style={{ border: 0, borderTop: "1px solid var(--line)", width: "100%" }} />
      <h4>2. Read the hidden byte, then carry on</h4>
      <p className="u-cap">A server shows the fingerprint of <span className="mono">secret + message</span>. You know the message and the length of the secret, but not the secret. You want the fingerprint of the message with extra text added.</p>
      <div className="s3-grid2">
        <div className="u-field"><label htmlFor={`${uid}-k`}>Secret (you do not see it)</label><input id={`${uid}-k`} value={secret} maxLength={6} onChange={(e) => setSecret(e.target.value)} autoComplete="off" spellCheck={false} /></div>
        <div className="u-field"><label htmlFor={`${uid}-m`}>Message</label><input id={`${uid}-m`} value={msg} maxLength={12} onChange={(e) => setMsg(e.target.value)} autoComplete="off" spellCheck={false} /></div>
        <div className="u-field"><label htmlFor={`${uid}-e`}>Text to add</label><input id={`${uid}-e`} value={ext} maxLength={12} onChange={(e) => setExt(e.target.value)} autoComplete="off" spellCheck={false} /></div>
      </div>
      <div role="status" className="s3-fig">
        <ul className="s3-kv">
          <li><span>Fingerprint shown</span><span className="mono">{toHex(ex.tag)}</span></li>
          <li><span>Hidden byte, 256 guesses</span><span><b>{ex.cands.length}</b> {ex.cands.length === 1 ? "guess fits" : "guesses fit"} the three bytes shown{ex.cands.length ? <>: <span className="mono">{ex.cands.map((c) => "0x" + h4(c)).join(", ")}</span></> : null}</span></li>
          <li><span>Forged fingerprint</span><span className="mono">{ex.forged.length ? ex.forged.map(toHex).join(" or ") : "none"}</span></li>
          <li><span>Real fingerprint of secret + message + 0x81 + added text</span><span className="mono">{toHex(ex.real)}</span></li>
        </ul>
        <p className="u-verdict">{ex.ok ? "The forgery matches, and the secret was never learned. The tiny sponge hides only 8 bits, so 256 guesses are enough to read them." : "No guess produced the real fingerprint (the message may be empty or the text too long)."}</p>
      </div>
    </figure>
  )
}
