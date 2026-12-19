"use client"
// Hero: one pixel image (1 byte per pixel) as plaintext, under ECB and under CTR. Real AES-128 from lib/modes,
// computed once after mount (ECB per distinct block, CTR in slices so the page stays responsive), shown as raw greyscale.
import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "@phosphor-icons/react"
import { DEMO, ctr, ecb } from "@/lib/modes"
import { H, PENGUIN, W } from "./penguin"
import "./modes.css"

type Stage = "plain" | "ecb" | "ctr"
const STAGES: { id: Stage; label: string; alt: string }[] = [
  { id: "plain", label: "Plaintext", alt: "A pixel-art penguin: the plaintext image" },
  { id: "ecb", label: "ECB", alt: "The same image under ECB: the penguin's outline is still visible as changes in the stripe pattern" },
  { id: "ctr", label: "CTR", alt: "The same image under CTR: uniform noise, no outline" },
]
const SLICE = 64 // blocks per CTR slice, 16 slices for the whole image

async function encryptImage(): Promise<{ ecb: number[]; ctr: number[] }> {
  const seen = new Map<string, number[]>()
  const e: number[] = []
  for (let i = 0; i < PENGUIN.length; i += 16) {
    const b = PENGUIN.slice(i, i + 16), k = b.join()
    let c = seen.get(k)
    if (!c) seen.set(k, (c = ecb(b, DEMO.key)))
    e.push(...c)
  }
  const c: number[] = []
  for (let blk = 0; blk < PENGUIN.length / 16; blk += SLICE) {
    await new Promise((r) => setTimeout(r))
    c.push(...ctr(PENGUIN.slice(blk * 16, (blk + SLICE) * 16), DEMO.key, DEMO.nonce, 1 + blk))
  }
  return { ecb: e, ctr: c }
}
let cached: Promise<{ ecb: number[]; ctr: number[] }> | undefined

function Pic({ data, alt }: { data: number[]; alt: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, img = new ImageData(W, H)
    data.forEach((v, i) => { img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255 })
    cv.getContext("2d")!.putImageData(img, 0, 0)
  }, [data])
  return <canvas ref={ref} width={W} height={H} className="md-pic" role="img" aria-label={alt} />
}

export function ModesHero() {
  const [enc, setEnc] = useState<{ ecb: number[]; ctr: number[] } | null>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [on, setOn] = useState(true)
  const [i, setI] = useState(0)
  const root = useRef<HTMLElement>(null)

  useEffect(() => {
    let live = true
    ;(cached ??= encryptImage()).then((r) => live && setEnc(r))
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => setMotion(mq.matches)
    sync(); mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([x]) => setOn(x.isIntersecting))
    io.observe(root.current!)
    return () => { live = false; mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && on && !!enc
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setI((n) => (n + 1) % 3), i === 0 ? 2200 : 3000)
    return () => clearTimeout(t)
  }, [running, i])

  const data = (s: Stage) => (s === "plain" ? PENGUIN : enc?.[s] ?? PENGUIN)

  const stage = STAGES[i]
  // Both layouts are in the page and CSS picks one by motion preference, so nothing jumps when scripts load.
  return (
    <figure className="md-hero" ref={root} aria-label="A penguin image as plaintext, under ECB and under CTR">
      <div className="u-panel">
        <div className="md-three">
          {STAGES.map((s) => (
            <div key={s.id}>
              <Pic data={data(s.id)} alt={s.alt} />
              <span className="u-cap">{s.label}</span>
            </div>
          ))}
        </div>
        <div className="md-loop">
          <Pic data={data(stage.id)} alt={stage.alt} />
          <div role="group" aria-label="Show" className="md-ctl">
            {STAGES.map((s, n) => (
              <button key={s.id} type="button" className="u-btn-quiet" aria-pressed={n === i} onClick={() => { setI(n); setPaused(true) }}>{s.label}</button>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Same image, same key. ECB (electronic codebook) gives equal blocks equal ciphertext, so the outline survives. CTR (counter mode) does not.</span>
        <button type="button" className="u-icon md-pause" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play animation" : "Pause animation"}>
          {paused ? <Play size={18} weight="fill" aria-hidden /> : <Pause size={18} weight="fill" aria-hidden />}
        </button>
      </figcaption>
    </figure>
  )
}
