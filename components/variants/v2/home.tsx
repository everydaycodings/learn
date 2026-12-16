"use client"

import "./v2.css"
import Link from "next/link"
import { useId, useMemo, useState, type CSSProperties, type KeyboardEvent } from "react"
import {
  AtomIcon, CpuIcon, FilmStripIcon, GlobeIcon, LockKeyIcon, MagnifyingGlassIcon, MathOperationsIcon, type Icon,
} from "@phosphor-icons/react"
import { latestLessons, searchCatalog, subjects, type Entry } from "@/lib/catalog"
import { SearchCommand, openSearch, useGoTo } from "@/components/search-command"
import { recordVisit, useContinueLearning } from "@/hooks/use-continue-learning"
import { VariantSwitcher } from "@/components/variant-switcher"
import { cn } from "@/lib/utils"
import { geistMono, hanken } from "./fonts"
import { TransitMap } from "./transit-map"
import { MessageInTransit } from "./demo"

const ICONS: Record<string, Icon> = { LockKey: LockKeyIcon, FilmStrip: FilmStripIcon, Globe: GlobeIcon, Cpu: CpuIcon, MathOperations: MathOperationsIcon, Atom: AtomIcon }
const lineIndex = (e: Entry) => subjects.findIndex((s) => s === e.subject)
const colorOf = (i: number) => ({ "--c": `var(--l${i})` }) as CSSProperties
const Chip = ({ i, children }: { i: number; children: React.ReactNode }) => (
  <span style={colorOf(i)} className="inline-grid h-6 min-w-8 place-items-center rounded bg-(--c) px-1.5 text-xs font-bold text-(--on)">{children}</span>
)
const Kbd = ({ children }: { children: React.ReactNode }) => (
  <kbd className="mono rounded border border-(--rule) bg-(--panel) px-1.5 py-0.5 text-xs">{children}</kbd>
)

function StationFinder({ query, setQuery }: { query: string; setQuery: (q: string) => void }) {
  const goTo = useGoTo()
  const id = useId()
  const [cursor, setCursor] = useState(0)
  const q = query.trim()
  const results = useMemo(() => (q ? searchCatalog(q, 6) : []), [q])
  const act = Math.min(cursor, results.length - 1)
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" && results.length) { e.preventDefault(); setCursor((act + 1) % results.length) }
    else if (e.key === "ArrowUp" && results.length) { e.preventDefault(); setCursor((act - 1 + results.length) % results.length) }
    else if (e.key === "Enter" && results[act]) { e.preventDefault(); goTo(results[act]) }
    else if (e.key === "Escape") { setQuery(""); setCursor(0) }
  }
  return (
    <div>
      <div className="relative">
        <MagnifyingGlassIcon aria-hidden weight="bold" className="pointer-events-none absolute left-4 top-1/2 size-6 -translate-y-1/2 text-(--mute)" />
        <input
          type="search"
          role="combobox"
          aria-label="Find a station: search subjects, topics and lessons"
          aria-expanded={results.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={results.length ? `${id}-${act}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          placeholder="Find a station: try “AES”, “TLS”, “primes”"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setCursor(0) }}
          onKeyDown={onKey}
          className="h-16 w-full rounded-lg border-2 border-(--ink) bg-(--panel) pl-14 pr-4 text-xl font-medium text-(--ink) placeholder:text-(--mute) focus-visible:outline-4 focus-visible:outline-offset-2 sm:text-2xl"
        />
      </div>
      <p className="mt-2 text-sm text-(--mute)">
        <Kbd>⌘K</Kbd> or <Kbd>/</Kbd> opens the finder on any page. <button type="button" onClick={() => openSearch(query)} className="font-semibold underline underline-offset-4">Open it here</button>
      </p>
      <ul id={`${id}-list`} role="listbox" aria-label="Matching stations" hidden={!results.length} className="mt-3 divide-y divide-(--rule) overflow-hidden rounded-lg border border-(--rule) bg-(--panel)">
        {results.map((e, i) => (
          <li
            key={e.id}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === act}
            onMouseEnter={() => setCursor(i)}
            onClick={() => goTo(e)}
            className={cn("flex cursor-pointer items-center gap-3 px-4 py-2.5", i === act && "bg-(--g) outline-2 -outline-offset-2 outline-(--focus)")}
          >
            <Chip i={lineIndex(e)}>{e.subject.symbol}</Chip>
            <span className="min-w-0 flex-1 truncate">
              <span className="text-(--mute)">{e.path.map((p) => `${p} › `).join("")}</span>
              <span className="font-bold">{e.title}</span>
            </span>
            <span className="text-xs capitalize text-(--mute)">{e.kind}</span>
          </li>
        ))}
      </ul>
      {q && !results.length && <p role="status" className="mt-3 text-(--mute)">No station by that name. Try a shorter word, like “key” or “dns”.</p>}
    </div>
  )
}

function LineBrowser({ active, onSelect }: { active: number | null; onSelect: (i: number | null) => void }) {
  const s = active === null ? null : subjects[active]
  return (
    <div>
      <ul className="flex flex-wrap gap-2" aria-label="Lines">
        {subjects.map((sub, i) => {
          const Ico = ICONS[sub.icon] ?? GlobeIcon
          const on = active === i
          return (
            <li key={sub.slug}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onSelect(on ? null : i)}
                style={colorOf(i)}
                className={cn(
                  "flex h-11 items-center gap-2 rounded-full border-2 border-(--c) pl-1.5 pr-4 text-sm font-bold",
                  on ? "bg-(--c) text-(--on)" : "bg-(--panel) text-(--ink) hover:bg-(--g)"
                )}
              >
                <span className={cn("grid size-8 place-items-center rounded-full", on ? "bg-(--on) text-(--c)" : "bg-(--c) text-(--on)")}><Ico weight="bold" className="size-5" aria-hidden /></span>
                {sub.title}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mt-6" aria-live="polite">
        {s ? (
          <div style={colorOf(active!)}>
            <h3 className="text-2xl font-extrabold">{s.title} line</h3>
            <p className="mt-1 max-w-[60ch] text-(--mute)">{s.blurb}</p>
            <div className="mt-5 grid gap-x-10 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
              {s.topics.map((t) => (
                <section key={t.slug}>
                  <h4 className="flex items-center gap-2 text-lg font-bold">
                    <span aria-hidden className="size-4 shrink-0 rounded-full border-[3.5px] border-(--ink) bg-white" />
                    <Link href={`/learn/${s.slug}/${t.slug}`} className="underline decoration-(--c) decoration-4 underline-offset-4">{t.title}</Link>
                  </h4>
                  <p className="mt-1 text-sm text-(--mute)">{t.blurb}</p>
                  {t.subtopics.map((st) => (
                    <div key={st.slug} className="mt-3">
                      <Link href={`/learn/${s.slug}/${t.slug}/${st.slug}`} className="text-sm font-semibold underline underline-offset-4">{st.title}</Link>
                      <ul className="mt-1 space-y-0.5">
                        {st.lessons.map((l) => (
                          <li key={l.slug} className="flex items-baseline justify-between gap-3 text-sm">
                            <Link href={`/learn/${s.slug}/${t.slug}/${st.slug}/${l.slug}`} onClick={() => recordVisit(`${s.slug}/${t.slug}/${st.slug}/${l.slug}`)} className="py-1 hover:underline">{l.title}</Link>
                            <span className="mono shrink-0 text-xs text-(--mute)">{l.minutes} min</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-(--mute)">Pick a line to isolate it on the map and read its stations here.</p>
        )}
      </div>
    </div>
  )
}

function Departures() {
  const rows = latestLessons.slice(0, 7)
  return (
    <div className="overflow-hidden rounded-lg bg-(--board) text-(--board-ink) ring-1 ring-(--board-rule)">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Latest lessons: minutes, line, lesson and languages</caption>
        <thead>
          <tr className="border-b border-(--board-rule) text-xs font-semibold uppercase tracking-wider text-(--board-mute)">
            <th scope="col" className="px-4 py-3 sm:w-24">Time</th>
            <th scope="col" className="px-2 py-3">Service</th>
            <th scope="col" className="hidden px-4 py-3 sm:table-cell sm:w-64">Platform</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} className="border-b border-(--board-rule) last:border-0 hover:bg-white/5">
              <td className="mono px-4 py-3 align-top text-lg font-medium text-(--amber)">{e.lesson!.minutes}<span className="ml-1 text-xs text-(--board-mute)">min</span></td>
              <td className="px-2 py-3">
                <Link href={e.href} onClick={() => recordVisit(e.id)} className="font-bold text-(--board-ink) hover:underline focus-visible:outline-(--amber)">{e.title}</Link>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-(--board-mute)">
                  <Chip i={lineIndex(e)}>{e.subject.symbol}</Chip>
                  {e.path.slice(1).join(" › ")}
                </div>
                <div className="mono mt-1 text-xs text-(--board-mute) sm:hidden">{e.lesson!.langs.join(" · ")}</div>
              </td>
              <td className="mono hidden px-4 py-3 align-top text-sm text-(--board-ink) sm:table-cell">{e.lesson!.langs.join(" · ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Home() {
  const [query, setQuery] = useState("")
  const [active, setActive] = useState<number | null>(null)
  const recent = useContinueLearning()
  const q = query.trim()
  const { hit, lineHit } = useMemo(() => {
    const hit = new Set<string>(), lineHit = new Set<string>()
    for (const e of q ? searchCatalog(q, 40) : []) {
      if (e.kind === "subject") lineHit.add(e.id)
      const p = e.id.split("/")
      for (let k = 1; k <= p.length; k++) hit.add(p.slice(0, k).join("/"))
    }
    return { hit, lineHit }
  }, [q])
  const sec = "mx-auto w-full max-w-[1280px] px-4 sm:px-8"

  return (
    <div className={cn("v2 min-h-screen pb-24", hanken.variable, geistMono.variable)}>
      <SearchCommand />
      <header className={cn(sec, "flex items-center justify-between py-5")}>
        <Link href="/v/2" className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight">
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-(--ink) text-(--g)"><span className="size-3.5 rounded-full border-[3px] border-(--g)" /></span>
          learn.everydaycodings
        </Link>
        <button type="button" onClick={() => openSearch()} className="flex h-10 items-center gap-2 rounded-md border border-(--rule) bg-(--panel) px-3 text-sm font-semibold">
          <MagnifyingGlassIcon aria-hidden weight="bold" /> Search <Kbd>⌘K</Kbd>
        </button>
      </header>

      <main>
        <section className={cn(sec, "pb-6 pt-6 sm:pt-10")} aria-labelledby="hero">
          <div className="grid gap-8 lg:grid-cols-[1fr_minmax(0,34rem)] lg:items-end">
            <div>
              <h1 id="hero" className="max-w-[16ch] text-[clamp(2.4rem,6vw,4.75rem)] font-extrabold leading-[1.02] tracking-[-0.025em] text-balance">
                Every subject is a line. Ride it to the lesson.
              </h1>
              <p className="mt-4 max-w-[48ch] text-lg text-(--mute)">
                Animated lessons on how technical things really work, from the first intuition to code you can run in seven languages.
              </p>
            </div>
            <StationFinder query={query} setQuery={setQuery} />
          </div>
        </section>

        <section className={cn(sec, "pb-12")} aria-labelledby="map-h">
          <h2 id="map-h" className="sr-only">Knowledge map</h2>
          <TransitMap hit={hit} lineHit={lineHit} active={active} onSelect={setActive} />
          <p className="mt-2 text-sm text-(--mute)">Lines are subjects, large rings are topics, small rings are subtopics. Lessons are the platforms: open a station to see them. Sample content.</p>
        </section>

        <section className={cn(sec, "pb-16")} aria-labelledby="lines-h">
          <h2 id="lines-h" className="mb-4 text-3xl font-extrabold tracking-tight">Choose a line</h2>
          <LineBrowser active={active} onSelect={setActive} />
        </section>

        {recent.length > 0 && (
          <section className={cn(sec, "pb-16")} aria-labelledby="cont-h">
            <h2 id="cont-h" className="mb-3 text-3xl font-extrabold tracking-tight">Continue where you got off</h2>
            <ul className="flex flex-wrap gap-2">
              {recent.map((e) => (
                <li key={e.id}>
                  <Link href={e.href} className="flex items-center gap-2 rounded-full border border-(--rule) bg-(--panel) py-1.5 pl-1.5 pr-4 font-semibold">
                    <Chip i={lineIndex(e)}>{e.subject.symbol}</Chip>
                    {e.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={cn(sec, "pb-16")} aria-labelledby="demo-h">
          <h2 id="demo-h" className="mb-6 text-3xl font-extrabold tracking-tight">A message in transit</h2>
          <MessageInTransit />
        </section>

        <section className={cn(sec, "pb-16")} aria-labelledby="dep-h">
          <h2 id="dep-h" className="mb-4 text-3xl font-extrabold tracking-tight">Latest departures</h2>
          <Departures />
        </section>
      </main>

      <footer className={cn(sec, "text-sm text-(--mute)")}>
        learn.everydaycodings · Lessons and subjects shown here are sample content.
      </footer>
      <VariantSwitcher current={2} />
    </div>
  )
}
