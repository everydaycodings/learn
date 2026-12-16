"use client"

import { useEffect, useRef, useState } from "react"
import { caesar, hex, xorBytes } from "@/lib/cipher"

const PATH = "M150 105H450V310H150V400"
const ARRIVE = [0, 300, 505, 895] // path length at each station
const STEPS = [
  { h: "Plaintext", p: "This is your message exactly as the sender holds it, readable by anyone who sees it. Type your own below and follow it down the page." },
  { h: "Encrypted block", p: "A cipher like AES mixes the message with a secret key until the bytes look random. We use plain XOR here as a stand-in: the same key always gives the same bytes back." },
  { h: "Licence server", p: "The key never travels with the video. A licence server hands it only to a player that proves it is allowed to play." },
  { h: "Decrypting player", p: "Inside the player the same key unscrambles the blocks and the picture appears. Without the key, all you ever hold is the red, locked bytes." },
]

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s)

function LockIcon({ x, y, open }: { x: number; y: number; open?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="none" strokeWidth="2.5" stroke={open ? "var(--data)" : "var(--lock)"}>
      <path d={open ? "M4 11V7a5 5 0 0 1 9-3" : "M4 11V7a5 5 0 0 1 10 0v4"} />
      <rect x="0" y="11" width="18" height="13" rx="2" fill="var(--panel)" />
    </g>
  )
}
function KeyIcon({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke="var(--key)" strokeWidth="3.5" strokeLinecap="round">
      <circle cx="9" cy="9" r="7" fill="var(--key-soft)" />
      <path d="M15 14 L36 35 M28 28 l5 -5 M23 23 l4 -4" />
    </g>
  )
}

export function Explainer() {
  const [text, setText] = useState("Hello, world")
  const [key, setKey] = useState("key")
  const [shift, setShift] = useState(3)
  const [active, setActive] = useState(0)
  const pathRef = useRef<SVGPathElement>(null)
  const trailRef = useRef<SVGPathElement>(null)
  const packetRef = useRef<SVGGElement>(null)
  const steps = useRef<(HTMLElement | null)[]>([])

  useEffect(() => {
    const path = pathRef.current, trail = trailRef.current, packet = packetRef.current
    if (!path || !trail || !packet) return
    const total = path.getTotalLength()
    const reduce = matchMedia("(prefers-reduced-motion: reduce)")
    let raf = 0
    const update = () => {
      raf = 0
      const c = steps.current.map((e) => { const r = e!.getBoundingClientRect(); return r.top + r.height / 2 })
      const mid = innerHeight * (innerWidth < 992 ? 0.72 : 0.5)
      let f = Math.min(3, Math.max(0, ((mid - c[0]) / (c[3] - c[0])) * 3))
      if (reduce.matches) f = Math.round(f)
      const i = Math.min(2, Math.floor(f))
      const len = ARRIVE[i] + (ARRIVE[i + 1] - ARRIVE[i]) * (f - i)
      const pt = path.getPointAtLength(len)
      packet.setAttribute("transform", `translate(${pt.x} ${pt.y})`)
      // the packet has been "played": fade it out over the last stretch so it never covers the decrypted message
      packet.style.opacity = String(Math.min(1, Math.max(0, (3 - f) / 0.25)))
      trail.style.strokeDasharray = `${len} ${total}`
      setActive(Math.round(f))
    }
    const req = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    addEventListener("scroll", req, { passive: true })
    addEventListener("resize", req)
    return () => { removeEventListener("scroll", req); removeEventListener("resize", req); cancelAnimationFrame(raf) }
  }, [])

  const { plain, keyStream, cipher } = xorBytes(text, key)
  const n = 6
  const show = (a: number[]) => a.slice(0, n)
  const decoded = new TextDecoder().decode(new Uint8Array(cipher.map((b, i) => b ^ keyStream[i])))
  const st = (i: number) => `st${active >= i ? "" : " off"}`
  const hl = (i: number) => (active === i ? "var(--data)" : "var(--ink)")
  const hw = (i: number) => (active === i ? 3 : 1.5)
  const locked = active === 1 || active === 2

  return (
    <div className="cw-ex">
      <div className="cw-stage cw-plate">
        <svg viewBox="0 0 600 500" role="img" aria-label={`Diagram: your message "${cut(text, 20)}" travels from plaintext, to an encrypted block, to a licence server, to a decrypting player. Currently showing stage ${active + 1}: ${STEPS[active].h}.`}>
          <path d={PATH} fill="none" stroke="var(--line)" strokeWidth="3" strokeDasharray="2 7" strokeLinecap="round" />
          <path ref={pathRef} d={PATH} fill="none" stroke="none" />
          <path ref={trailRef} className="trail" d={PATH} fill="none" stroke="var(--data)" strokeWidth="4" strokeLinecap="round" strokeDasharray="0 2000" />

          {/* 1 plaintext */}
          <g className={st(0)}>
            <rect className="hl" x="30" y="40" width="240" height="130" rx="6" fill="var(--panel)" stroke={hl(0)} strokeWidth={hw(0)} />
            <text x="46" y="68" fontSize="19" fontWeight="650">Plaintext</text>
            <text x="46" y="105" fontSize="20" className="d" fontWeight="500">{cut(text, 16)}</text>
            <text x="46" y="136" fontSize="15" className="m mono">+{shift} Caesar: {cut(caesar(text, shift), 12)}</text>
            <text x="46" y="157" fontSize="14" className="m">readable by anyone</text>
          </g>
          {/* 2 cipher block */}
          <g className={st(1)}>
            <rect className="hl" x="330" y="40" width="240" height="170" rx="6" fill="var(--panel)" stroke={hl(1)} strokeWidth={hw(1)} />
            <text x="346" y="68" fontSize="19" fontWeight="650">Cipher block</text>
            {([["msg", show(plain), "var(--ink)"], ["key", show(keyStream), "var(--key-ink)"], ["out", show(cipher), "var(--data)"]] as const).map(([lab, bytes, col], r) => (
              <g key={lab} transform={`translate(0 ${r * 36})`}>
                <text x="346" y="111" fontSize="14" className="m">{lab}</text>
                {bytes.map((b, i) => (
                  <g key={i}>
                    <rect x={382 + i * 30} y="92" width="27" height="26" rx="3" fill={lab === "key" ? "var(--key-soft)" : lab === "out" ? "var(--data-soft)" : "var(--ground)"} stroke="var(--line)" />
                    <text x={395.5 + i * 30} y="110" fontSize="14" textAnchor="middle" className="mono num" style={{ fill: col }}>{hex(b)}</text>
                  </g>
                ))}
              </g>
            ))}
            <text x="346" y="200" fontSize="13" className="m">{plain.length > n ? `first ${n} of ${plain.length} bytes` : `${plain.length} bytes`} · XOR</text>
          </g>
          {/* 3 licence server */}
          <g className={st(2)}>
            <rect className="hl" x="330" y="250" width="240" height="130" rx="6" fill="var(--panel)" stroke={hl(2)} strokeWidth={hw(2)} />
            <text x="346" y="278" fontSize="19" fontWeight="650">Licence server</text>
            <line x1="346" x2="554" y1="290" y2="290" stroke="var(--line)" />
            <KeyIcon x={350} y={304} />
            <text x="400" y="326" fontSize="17" className="k mono" fontWeight="600">{cut(key || "(empty)", 11)}</text>
            <text x="346" y="362" fontSize="14" className="m">gives the key to approved players</text>
          </g>
          {/* 4 player */}
          <g className={st(3)}>
            <rect className="hl" x="30" y="320" width="240" height="150" rx="10" fill="var(--panel)" stroke={hl(3)} strokeWidth={hw(3)} />
            <rect x="44" y="334" width="212" height="100" rx="4" fill={active === 3 ? "var(--data-soft)" : "var(--lock-soft)"} />
            {active === 3 ? (
              <text x="150" y="391" fontSize="19" textAnchor="middle" fontWeight="600" className="d">{cut(decoded, 16)}</text>
            ) : (
              <>
                <text x="150" y="372" fontSize="14" textAnchor="middle" className="mono l">{show(cipher).slice(0, 5).map(hex).join(" ")}</text>
                <text x="150" y="400" fontSize="15" textAnchor="middle" className="l" fontWeight="600">locked</text>
              </>
            )}
            <text x="44" y="458" fontSize="16" fontWeight="650">Decrypting player</text>
          </g>

          {/* travelling packet */}
          <g ref={packetRef} transform="translate(150 105)">
            <rect x="-22" y="-15" width="44" height="30" rx="5" fill="var(--data)" stroke="var(--ink)" strokeWidth="1.5" />
            <text x="0" y="5" fontSize="14" textAnchor="middle" className="mono" style={{ fill: "var(--sel-fg)" }}>{locked ? hex(cipher[0] ?? 0) : cut(text, 3)}</text>
            <LockIcon x={10} y={-34} open={!locked} />
            {active === 2 && <KeyIcon x={-48} y={-6} />}
          </g>
        </svg>
      </div>

      <ol className="cw-steps">
        {STEPS.map((s, i) => (
          <li key={s.h} ref={(el) => { steps.current[i] = el }} className="cw-step" aria-current={active === i ? "step" : undefined}>
            <div>
              <h3>{s.h}</h3>
              <p>{s.p}</p>
              {i === 0 && (
                <div className="cw-ctrl cw-plate">
                  <label>
                    Your message
                    <input type="text" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} />
                  </label>
                  <label className="key-l">
                    Secret key
                    <input type="text" className="key" value={key} maxLength={12} onChange={(e) => setKey(e.target.value)} />
                  </label>
                  <label>
                    <span>Caesar shift: <span className="num">{shift}</span></span>
                    <input type="range" min={1} max={25} value={shift} onChange={(e) => setShift(+e.target.value)} />
                  </label>
                </div>
              )}
              {i === 1 && (
                <p className="mono num cw-muted" style={{ marginTop: "0.75rem", fontSize: "0.85rem", wordBreak: "break-all" }}>
                  {cipher.length ? cipher.map(hex).join(" ") : "Type a message in step 1."}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
