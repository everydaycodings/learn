"use client"

import { useEffect, useRef, useState } from "react"

type Item = { id: string; text: string; level: 2 | 3; min?: number }

/** Minutes to read the prose between an h2 and the next one (~220 wpm). Code, figures and collapsed asides are left out. */
function readMinutes(h: Element) {
  const lv = h.closest<HTMLElement>(".l-level") // a level's time comes from meta
  if (lv) return Number(lv.dataset.minutes)
  let n = 0
  for (let e = h.nextElementSibling; e && e.tagName !== "H2"; e = e.nextElementSibling) {
    const c = e.cloneNode(true) as Element
    c.querySelectorAll("pre, details, figure, .scr-fig, .sp, .cb, .l-check").forEach((x) => x.remove())
    n += (c.textContent ?? "").split(/\s+/).filter(Boolean).length
  }
  return Math.max(1, Math.round(n / 220))
}

/** Open every closed <details> around an element (levels, primers, deeper) so it can be scrolled to. */
function reveal(el: Element | null) {
  for (let d = el?.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true
}
const target = () => document.getElementById(decodeURIComponent(location.hash.slice(1)))

/** Table of contents read from the article's h2/h3 ids, with scroll-spy. One sticky <details>, collapsed by default. */
export function Toc() {
  const [items, setItems] = useState<Item[]>([])
  const [active, setActive] = useState("")
  const box = useRef<HTMLDetailsElement>(null)
  const [hidden, setHidden] = useState(false)
  // Wide screens only: the sidebar can be folded away. Remembered across lessons.
  const [folded, setFolded] = useState(false)
  useEffect(() => {
    try { if (localStorage.getItem("toc-folded")) requestAnimationFrame(() => setFolded(true)) } catch {}
  }, [])
  const fold = (f: boolean) => {
    setFolded(f)
    try { if (f) localStorage.setItem("toc-folded", "1"); else localStorage.removeItem("toc-folded") } catch {}
  }

  useEffect(() => {
    const hs = [...document.querySelectorAll<HTMLElement>(".l-prose h2[id], .l-prose h3[id]")].filter((h) => !h.closest(".l-primer"))
    const raf = requestAnimationFrame(() => setItems(hs.map((h) => ({ id: h.id, text: h.textContent ?? "", level: h.tagName === "H2" ? 2 : 3, min: h.tagName === "H2" ? readMinutes(h) : undefined }))))
    // Active heading = the last one whose top has passed 30% down the viewport. Measured, not inferred from
    // observer events, so long jumps (links, the browser's find) never leave a stale entry.
    const pick = () => {
      const line = innerHeight * 0.3
      // headings inside closed levels have no box: skip them
      const shown = hs.filter((h) => h.getClientRects().length)
      setActive((shown.filter((h) => h.getBoundingClientRect().top < line).pop() ?? shown[0])?.id ?? "")
    }
    // A link or address that points inside a closed level: open it, then scroll there.
    const goHash = () => {
      const t = target()
      if (!t) return
      reveal(t)
      t.scrollIntoView()
    }
    goHash()
    addEventListener("hashchange", goHash)
    document.addEventListener("toggle", pick, true)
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
      removeEventListener("hashchange", goHash)
      document.removeEventListener("toggle", pick, true)
    }
  }, [])

  // Keep the current entry in view when the list itself scrolls (the sidebar on short windows). Never scrolls the page.
  useEffect(() => {
    const a = box.current?.querySelector("[aria-current]"), nav = a?.closest("nav")
    if (!a || !nav) return
    const r = a.getBoundingClientRect(), n = nav.getBoundingClientRect()
    if (r.top < n.top || r.bottom > n.bottom) nav.scrollTop += r.top - n.top - n.height / 2
  }, [active])

  if (!items.length) return null
  const current = items.find((i) => i.id === active)
  return (
    <>
    <button type="button" className="l-toc-fold" aria-expanded={!folded} aria-label={folded ? "Show contents" : "Hide contents"} title={folded ? "Show contents" : "Hide contents"} onClick={() => fold(!folded)} />
    <details className="l-toc" ref={box} data-hidden={hidden || undefined} data-folded={folded || undefined}>
      <summary>
        <span className="l-toc-label">On this page</span>
        {current && <span className="l-toc-now">{current.text}</span>}
      </summary>
      <nav aria-label="On this page">
        <ol>
          {items.map((i) => (
            <li key={i.id} className={i.level === 3 ? "is-sub" : undefined}>
              <a href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined} onClick={() => { reveal(document.getElementById(i.id)); box.current?.removeAttribute("open") }}>
                {i.text}
                {i.min && <span className="l-toc-time">· {i.min} min</span>}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
    </>
  )
}
