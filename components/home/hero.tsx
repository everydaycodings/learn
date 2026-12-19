"use client"

import { useId, useRef, useState } from "react"
import { MagnifyingGlassIcon } from "@phosphor-icons/react"
import { useGoTo } from "@/components/search-command"
import Link from "next/link"
import { useContinueLearning } from "@/hooks/use-continue-learning"
import { useReviewState } from "@/hooks/use-review"
import { dueIds } from "@/lib/review"
import { searchCatalog, type Entry } from "@/lib/catalog"
import { EntryLink } from "./entry-link"

const KIND: Record<Entry["kind"], string> = { subject: "Subject", topic: "Topic", subtopic: "Subtopic", lesson: "Lesson" }
const TRY = ["AES", "Widevine", "TLS handshake", "Fourier"]

export function HeroSearch() {
  const [q, setQ] = useState("")
  const [act, setAct] = useState(0)
  const [focused, setFocused] = useState(false)
  const goTo = useGoTo()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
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
    <div className="s-search" role="search" suppressHydrationWarning>
      <div className="s-field">
        <MagnifyingGlassIcon size={20} aria-hidden />
        <input
          ref={input}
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
        <ul id={`${id}-list`} role="listbox" aria-label="Search results" className="s-results">
          {results.map((r, i) => (
            <li
              key={r.id}
              id={opt(i)}
              role="option"
              aria-selected={i === act}
              className="s-opt"
              onMouseEnter={() => setAct(i)}
              onMouseDown={(e) => { e.preventDefault(); goTo(r) }}
            >
              <b>{r.title}</b>
              <small><em>{KIND[r.kind]}</em>{r.path.length > 0 && ` in ${r.path.join(" › ")}`}</small>
            </li>
          ))}
          {!results.length && <li className="s-empty">Nothing matches “{q.trim()}”. Try a shorter word, like “cipher”.</li>}
        </ul>
      )}
      <p className="sr-only" role="status" aria-live="polite">{open ? `${results.length} results` : ""}</p>
      <p className="s-hint">
        Try
        {TRY.map((t, i) => (
          <span key={t}>
            <button type="button" className="s-try" onClick={() => { setQ(t); setAct(0); input.current?.focus() }}>{t}</button>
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
    <p className="s-resume">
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

/** "3 questions to review", only when some are due. `known` filters out stored ids whose question no longer exists. */
export function ReviewDue({ known }: { known: string[] }) {
  const state = useReviewState()
  const n = dueIds(state, new Date()).filter((id) => known.includes(id)).length
  if (!n) return null
  return (
    <p className="s-resume">
      <Link href="/review">{n} {n === 1 ? "question" : "questions"} to review</Link>
    </p>
  )
}
