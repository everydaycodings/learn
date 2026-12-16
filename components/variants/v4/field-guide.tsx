"use client"

import { useId, useMemo, useState, type KeyboardEvent } from "react"
import Link from "next/link"
import { MagnifyingGlassIcon } from "@phosphor-icons/react"
import { latestLessons, searchCatalog, type Entry } from "@/lib/catalog"
import { SearchCommand, openSearch, useGoTo } from "@/components/search-command"
import { recordVisit, useContinueLearning } from "@/hooks/use-continue-learning"
import { VariantSwitcher } from "@/components/variant-switcher"
import { atkinson, gloock } from "./fonts"
import { Plate } from "./plate"
import { Chapters, Contents } from "./chapters"
import "./field.css"

function LessonLine({ e }: { e: Entry }) {
  return (
    <Link href={e.href} onClick={() => recordVisit(e.id)} className="fg-entry group block py-3">
      <span className="flex gap-2">
        <span className="fg-display text-xl sm:text-2xl">{e.title}</span>
        <span className="fg-dots" aria-hidden />
        <span className="fg-num fg-brass shrink-0">{e.lesson!.minutes} min</span>
      </span>
      <span className="fg-dim block text-base">
        {e.path.join(" › ")} · <span className="fg-mono text-sm">{e.lesson!.langs.join(" ")}</span>
      </span>
    </Link>
  )
}

function Lookup() {
  const id = useId()
  const goTo = useGoTo()
  const [q, setQ] = useState("")
  const [active, setActive] = useState(0)
  const results = useMemo(() => searchCatalog(q, 8), [q])
  const open = q.trim().length > 0

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") return setQ("")
    if (!results.length) return
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      const d = e.key === "ArrowDown" ? 1 : -1
      setActive((a) => (a + d + results.length) % results.length)
    } else if (e.key === "Enter") goTo(results[Math.min(active, results.length - 1)])
  }

  return (
    <div>
      <div className="fg-deep flex items-center gap-3 border-2 border-(--fg-brass) px-4">
        <MagnifyingGlassIcon size={26} aria-hidden className="fg-brass shrink-0" />
        <input
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && results.length ? `${id}-o${Math.min(active, results.length - 1)}` : undefined}
          aria-autocomplete="list"
          aria-label="Look something up"
          value={q}
          onChange={(e) => (setQ(e.target.value), setActive(0))}
          onKeyDown={onKey}
          placeholder="Look something up…"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent py-4 text-xl outline-none placeholder:text-(--fg-dim) sm:text-2xl"
        />
      </div>
      <p className="fg-dim mt-2 text-sm">
        Press <kbd className="fg-mono border fg-hair px-1.5">/</kbd> or <kbd className="fg-mono border fg-hair px-1.5">⌘K</kbd> (Ctrl+K) to look something up from any page.{" "}
        <button type="button" onClick={() => openSearch(q)} className="fg-entry fg-brass font-bold underline">Open the full index</button>
      </p>
      <p className="sr-only" role="status">{open ? `${results.length} entries found` : ""}</p>
      <ul id={`${id}-list`} role="listbox" aria-label="Index entries" hidden={!open || !results.length} className="mt-4 border-y fg-hair">
        {results.map((e, i) => (
          <li
            key={e.id}
            id={`${id}-o${i}`}
            role="option"
            aria-selected={i === active}
            onMouseMove={() => setActive(i)}
            onClick={() => goTo(e)}
            className="fg-row flex cursor-pointer flex-wrap items-baseline gap-x-2 px-2 py-2.5"
          >
            <span className="fg-display text-xl">{e.title}</span>
            <span className="fg-dots hidden sm:block" aria-hidden />
            <span className="fg-dim text-base">{e.path.length ? e.path.join(" › ") : "Subject"}</span>
          </li>
        ))}
      </ul>
      {open && !results.length && (
        <p className="mt-4">Nothing is indexed under “{q}”. Try a shorter word, such as “aes” or “key”.</p>
      )}
    </div>
  )
}

const H2 = "fg-display text-4xl sm:text-5xl"

export function FieldGuide() {
  const recent = useContinueLearning()
  return (
    <div className={`fg-root ${gloock.variable} ${atkinson.variable}`}>
      <SearchCommand />
      <header className="fg-hair border-b">
        <div className="mx-auto flex max-w-6xl items-baseline justify-between gap-4 px-5 py-3 sm:px-8">
          <span className="fg-display text-lg">learn.everydaycodings</span>
          <span className="fg-dim hidden text-sm italic sm:block">A field guide to how things work</span>
          <button type="button" onClick={() => openSearch()} className="fg-entry fg-dim text-sm font-bold">
            Index <span aria-hidden>·</span> <kbd className="fg-mono">⌘K</kbd>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        <section className="pt-16 pb-14 sm:pt-24 sm:pb-20" aria-labelledby="hero">
          <h1 id="hero" className="fg-display max-w-4xl text-[clamp(2.75rem,8vw,5.5rem)] leading-[1.02]">
            How things work, looked up and shown.
          </h1>
          <p className="fg-dim mt-5 max-w-[60ch] text-xl">
            A pocket reference for technology. Each entry is a short animated demo, then the terms, then code you can write yourself.
          </p>
          <div className="mt-10 max-w-3xl">
            <Lookup />
          </div>
        </section>

        {recent.length > 0 && (
          <section aria-labelledby="cont" className="fg-hair border-t py-10">
            <h2 id="cont" className="fg-display text-3xl">Where you left the bookmark</h2>
            <ul className="mt-3 max-w-3xl">
              {recent.map((e) => <li key={e.id}><LessonLine e={e} /></li>)}
            </ul>
          </section>
        )}

        <section aria-labelledby="demo" className="fg-hair border-t py-14 sm:py-20">
          <h2 id="demo" className={H2}>Try the oldest cipher</h2>
          <p className="fg-dim mt-2 mb-8 max-w-[60ch]">Type a message and turn the wheel. This is the first plate of the cryptography chapter.</p>
          <Plate />
        </section>

        <section aria-labelledby="subjects" className="fg-hair border-t py-14 sm:py-20">
          <h2 id="subjects" className={H2}>Subjects</h2>
          <p className="fg-dim mt-2 mb-8 max-w-[60ch]">Choose a tab to open its chapter in place: topics, then subtopics, then lessons with their reading time.</p>
          <Chapters />
        </section>

        <section aria-labelledby="map" className="fg-hair border-t py-14 sm:py-20">
          <h2 id="map" className={H2}>Contents</h2>
          <p className="fg-dim mt-2 mb-8 max-w-[60ch]">The whole guide on one page. Numbers count lessons.</p>
          <Contents />
        </section>

        <section aria-labelledby="latest" className="fg-hair border-t py-14 sm:py-20">
          <h2 id="latest" className={H2}>New in this edition</h2>
          <ul className="mt-6 max-w-3xl">
            {latestLessons.slice(0, 6).map((e) => <li key={e.id}><LessonLine e={e} /></li>)}
          </ul>
        </section>
      </main>

      <footer className="fg-hair border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 pt-6 pb-24 text-sm sm:px-8">
          <p className="fg-dim">Sample content: these lessons are placeholders while the first real ones are written.</p>
          <p className="fg-display fg-brass">learn.everydaycodings</p>
        </div>
      </footer>
      <VariantSwitcher current={4} />
    </div>
  )
}
