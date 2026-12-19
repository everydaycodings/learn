"use client"

import { useEffect, useRef, useState } from "react"

type Item = { id: string; text: string; level: 2 | 3; min?: number }

/** Minutes to read the prose between an h2 and the next one (~220 wpm). Code, figures and collapsed asides are left out. */
function readMinutes(h: Element) {
  let n = 0
  for (let e = h.nextElementSibling; e && e.tagName !== "H2"; e = e.nextElementSibling) {
    const c = e.cloneNode(true) as Element
    c.querySelectorAll("pre, details, figure, .scr-fig, .sp, .cb, .l-check").forEach((x) => x.remove())
    n += (c.textContent ?? "").split(/\s+/).filter(Boolean).length
  }
  return Math.max(1, Math.round(n / 220))
}

/** Table of contents read from the article's h2/h3 ids, with scroll-spy. One sticky <details>, collapsed by default. */
export function Toc() {
  const [items, setItems] = useState<Item[]>([])
  const [active, setActive] = useState("")
  const box = useRef<HTMLDetailsElement>(null)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const hs = [...document.querySelectorAll<HTMLElement>(".l-prose h2[id], .l-prose h3[id]")]
    const raf = requestAnimationFrame(() => setItems(hs.map((h) => ({ id: h.id, text: h.textContent ?? "", level: h.tagName === "H2" ? 2 : 3, min: h.tagName === "H2" ? readMinutes(h) : undefined }))))
    // Active heading = the last one whose top has passed 30% down the viewport. Measured, not inferred from
    // observer events, so long jumps (links, the browser's find) never leave a stale entry.
    const pick = () => {
      const line = innerHeight * 0.3
      setActive((hs.filter((h) => h.getBoundingClientRect().top < line).pop() ?? hs[0])?.id ?? "")
    }
    const io = new IntersectionObserver(pick, { rootMargin: "0px 0px -70% 0px" })
    addEventListener("scrollend", pick)
    hs.forEach((h) => io.observe(h))
    // Step aside while the step player is on screen: it has its own controls and needs the room.
    const st = document.querySelector(".sp")
    const stIo = new IntersectionObserver(([e]) => setHidden(e.isIntersecting && e.intersectionRect.height > innerHeight * 0.5), {
      threshold: Array.from({ length: 21 }, (_, i) => i / 20),
    })
    if (st) stIo.observe(st)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      stIo.disconnect()
      removeEventListener("scrollend", pick)
    }
  }, [])

  if (!items.length) return null
  const current = items.find((i) => i.id === active)
  return (
    <details className="l-toc" ref={box} data-hidden={hidden || undefined}>
      <summary>
        <span className="l-toc-label">On this page</span>
        {current && <span className="l-toc-now">{current.text}</span>}
      </summary>
      <nav aria-label="On this page">
        <ol>
          {items.map((i) => (
            <li key={i.id} className={i.level === 3 ? "is-sub" : undefined}>
              <a href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined} onClick={() => box.current?.removeAttribute("open")}>
                {i.text}
                {i.min && <span className="l-toc-time">· {i.min} min</span>}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  )
}
