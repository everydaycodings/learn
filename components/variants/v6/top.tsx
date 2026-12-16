"use client"

import { useId, useState } from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { MagnifyingGlassIcon, MoonIcon, SunIcon } from "@phosphor-icons/react"
import { openSearch, useGoTo } from "@/components/search-command"
import { useContinueLearning } from "@/hooks/use-continue-learning"
import { searchCatalog, type Entry } from "@/lib/catalog"
import { EntryLink } from "./lesson-link"

export function Header() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <header className="v6-head">
      <div className="v6-wrap">
        <Link href="/v/6" className="v6-brand">
          learn<span>.everydaycodings</span>
        </Link>
        <div className="v6-tools">
          <button type="button" className="v6-iconbtn" onClick={() => openSearch()}>
            <MagnifyingGlassIcon size={16} aria-hidden />
            Search <kbd>⌘K</kbd>
          </button>
          <button
            type="button"
            className="v6-iconbtn round"
            aria-label="Toggle dark mode"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <SunIcon size={16} className="hidden dark:block" aria-hidden />
            <MoonIcon size={16} className="dark:hidden" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  )
}

const KIND: Record<Entry["kind"], string> = { subject: "Subject", topic: "Topic", subtopic: "Subtopic", lesson: "Lesson" }
const TRY = ["AES", "Widevine", "TLS handshake", "Fourier"]

export function HeroSearch() {
  const [q, setQ] = useState("")
  const [act, setAct] = useState(0)
  const [focused, setFocused] = useState(false)
  const goTo = useGoTo()
  const id = useId()
  const results = searchCatalog(q, 6)
  const open = focused && q.trim() !== ""
  const opt = (i: number) => `${id}-o${i}`

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" && results.length) { e.preventDefault(); setAct((act + 1) % results.length) }
    else if (e.key === "ArrowUp" && results.length) { e.preventDefault(); setAct((act - 1 + results.length) % results.length) }
    else if (e.key === "Enter" && results[act]) { e.preventDefault(); goTo(results[act]) }
    else if (e.key === "Escape") { setQ(""); setAct(0) }
  }

  return (
    <div className="v6-search" role="search">
      <div className="v6-field">
        <MagnifyingGlassIcon size={20} aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-label="Search subjects, topics and lessons"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && results[act] ? opt(act) : undefined}
          placeholder="What do you want to learn?"
          autoComplete="off"
          spellCheck={false}
          value={q}
          onChange={(e) => { setQ(e.target.value); setAct(0) }}
          onKeyDown={onKey}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        <kbd aria-hidden>/</kbd>
      </div>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label="Search results" className="v6-results">
          {results.map((r, i) => (
            <li
              key={r.id}
              id={opt(i)}
              role="option"
              aria-selected={i === act}
              className="v6-opt"
              onMouseEnter={() => setAct(i)}
              onMouseDown={(e) => { e.preventDefault(); goTo(r) }}
            >
              <b>{r.title}</b>
              <small><em>{KIND[r.kind]}</em>{r.path.length > 0 && ` · ${r.path.join(" › ")}`}</small>
            </li>
          ))}
          {!results.length && <li className="v6-empty">Nothing matches “{q.trim()}”. Try a shorter word, like “cipher”.</li>}
        </ul>
      )}
      <p className="sr-only" role="status" aria-live="polite">{open ? `${results.length} results` : ""}</p>
      <p className="v6-hint">
        Try
        {TRY.map((t, i) => (
          <span key={t}>
            <button type="button" className="v6-try" onClick={() => openSearch(t)}>{t}</button>
            {i < TRY.length - 1 && ","}
          </span>
        ))}
      </p>
    </div>
  )
}

export function Resume() {
  const recent = useContinueLearning()
  if (!recent.length) return null
  return (
    <p className="v6-resume">
      Pick up where you left off:{" "}
      <EntryLink entry={recent[0]}>{recent[0].title}</EntryLink>
      {recent.length > 1 && (
        <>
          {" "}or <EntryLink entry={recent[1]}>{recent[1].title}</EntryLink>
        </>
      )}
    </p>
  )
}
