"use client"

import { useEffect, useId, useMemo, useState } from "react"
import { flushSync } from "react-dom"
import Link from "next/link"
import { MagnifyingGlassIcon } from "@phosphor-icons/react"
import { latestLessons, searchCatalog, subjects } from "@/lib/catalog"
import { SearchCommand, openSearch, useGoTo } from "@/components/search-command"
import { useContinueLearning, recordVisit } from "@/hooks/use-continue-learning"
import { VariantSwitcher } from "@/components/variant-switcher"
import { hueOf, numberOf, symbolOf } from "./data"
import { Table } from "./table"
import { Shell } from "./shell"
import { Reaction } from "./reaction"

const hue = (slug: string) => ({ "--h": hueOf(slug) }) as React.CSSProperties

function Hero({ onQuery }: { onQuery: (q: string) => void }) {
  const go = useGoTo()
  const id = useId()
  const [q, setQ] = useState("")
  const [active, setActive] = useState(0)
  const res = useMemo(() => searchCatalog(q, 6), [q])
  const set = (v: string) => { setQ(v); setActive(0); onQuery(v) }
  return (
    <div className="pt-search">
      <div className="pt-field">
        <MagnifyingGlassIcon weight="bold" aria-hidden />
        <input
          role="combobox"
          aria-label="Search every topic and lesson"
          aria-expanded={res.length > 0}
          aria-controls={id}
          aria-activedescendant={res.length ? `${id}-${active}` : undefined}
          aria-autocomplete="list"
          placeholder="Search: AES, widevine, handshake…"
          value={q}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, res.length - 1)) }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
            else if (e.key === "Enter" && res[active]) { e.preventDefault(); go(res[active]) }
            else if (e.key === "Escape" && q) set("")
          }}
        />
      </div>
      <p className="pt-hint">
        Matching tiles light up below; the rest fade. Press <kbd>Enter</kbd> to open the top hit, or <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd> / <kbd>/</kbd> for the palette anywhere.{" "}
        <button type="button" onClick={() => openSearch(q)}>Open palette</button>
      </p>
      <ul id={id} role="listbox" aria-label="Search results" className="pt-results" hidden={!res.length}>
        {res.map((e, i) => (
          <li key={e.id} id={`${id}-${i}`} role="option" aria-selected={i === active} data-active={i === active ? "" : undefined} style={hue(e.subject.slug)} onMouseEnter={() => setActive(i)} onClick={() => go(e)}>
            <span className="pt-chip" aria-hidden><b>{symbolOf(e.id)}</b></span>
            <span>
              <strong>{e.title}</strong>
              <small>{e.path.length ? e.path.join(" / ") : "subject"} · {e.kind}</small>
            </span>
          </li>
        ))}
      </ul>
      {q.trim() && !res.length && <p className="pt-hint" role="status">No tile matches “{q.trim()}”. Try a shorter word.</p>}
    </div>
  )
}

export function Home() {
  const [query, setQuery] = useState("")
  const [openId, setOpenId] = useState<string | null>(null)
  const [fam, setFam] = useState<string | null>(null)
  const recent = useContinueLearning()
  const hits = useMemo(() => (query.trim() ? new Set(searchCatalog(query, 200).map((e) => e.id)) : null), [query])

  const open = (id: string | null) => {
    const apply = () => flushSync(() => setOpenId(id))
    if (id) setFam(id.split("/")[0])
    const root = document.documentElement
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply()
    root.classList.add("pt-vt")
    document.startViewTransition(apply).finished.finally(() => root.classList.remove("pt-vt"))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      if (e.key === "Escape" && openId && !(t instanceof HTMLInputElement)) open(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const shellSlug = fam ?? subjects[0].slug
  return (
    <>
      <header className="pt-head">
        <span className="pt-logo" aria-hidden>Le</span>
        <p>
          <strong>learn.everydaycodings</strong>
          <span>A notebook that shows how technical things work, then lets you build them.</span>
        </p>
      </header>
      <main>
        <section className="pt-hero" aria-labelledby="h1">
          <h1 id="h1">Every idea is an element.</h1>
          <Hero onQuery={setQuery} />
        </section>

        {recent.length > 0 && (
          <section className="pt-recent" aria-labelledby="h-recent">
            <h2 id="h-recent">Pick up where you left off</h2>
            <ul>
              {recent.slice(0, 4).map((e) => (
                <li key={e.id} style={hue(e.subject.slug)}>
                  <Link href={e.href} onClick={() => recordVisit(e.id)}>
                    <span className="pt-chip" aria-hidden><b>{symbolOf(e.id)}</b></span>
                    <span><strong>{e.title}</strong><small>{e.path.join(" / ")}</small></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="pt-section" aria-labelledby="h-table">
          <div className="pt-section-head">
            <h2 id="h-table">The table of concepts</h2>
            <p>Each row is a family. Press a tile to open it in place; <kbd>Esc</kbd> folds it back. <span className="pt-mono">m</span> is minutes, <span className="pt-mono">L</span> is lessons.</p>
          </div>
          <div className="pt-legend" role="group" aria-label="Families: choose one to focus the table and the map">
            {subjects.map((s) => (
              <button key={s.slug} type="button" aria-pressed={fam === s.slug} style={hue(s.slug)} onClick={() => setFam(fam === s.slug ? null : s.slug)}>
                <span className="pt-chip" aria-hidden><b>{s.symbol}</b></span>
                {s.title}
              </button>
            ))}
          </div>
          <Table hits={hits} fam={fam} openId={openId} onOpen={open} />
        </section>

        <section className="pt-section" aria-labelledby="h-shell">
          <div className="pt-section-head">
            <h2 id="h-shell">Shells of {subjects.find((s) => s.slug === shellSlug)!.title}</h2>
            <p>Subject at the nucleus, then topics, subtopics and lessons outward. Pick a family above to change it.</p>
          </div>
          <Shell slug={shellSlug} />
        </section>

        <section className="pt-section" aria-labelledby="h-react">
          <div className="pt-section-head">
            <h2 id="h-react">A reaction: XOR encryption</h2>
            <p>Combine two tiles and a third appears. Change the text or the key and watch the bits flip.</p>
          </div>
          <Reaction />
        </section>

        <section className="pt-section" aria-labelledby="h-new">
          <div className="pt-section-head"><h2 id="h-new">Newly discovered</h2></div>
          <ol className="pt-latest">
            {latestLessons.slice(0, 6).map((e) => (
              <li key={e.id} style={hue(e.subject.slug)}>
                <Link href={e.href} onClick={() => recordVisit(e.id)}>
                  <span className="pt-chip" aria-hidden><b>{symbolOf(e.id)}</b><i className="pt-mono">{numberOf(e.id)}</i></span>
                  <span className="pt-lt">
                    <strong>{e.title}</strong>
                    <small>{e.path.join(" / ")}</small>
                  </span>
                  <span className="pt-mono pt-lm">{e.lesson!.minutes} min · {e.lesson!.langs.join(" ")}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="pt-foot">
        <p>Sample content: these subjects and lessons are placeholders while the real notebook is written.</p>
      </footer>
      <SearchCommand />
      <VariantSwitcher current={3} />
    </>
  )
}
