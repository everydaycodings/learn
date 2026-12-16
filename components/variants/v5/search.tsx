"use client"

import { useId, useState } from "react"
import { MagnifyingGlassIcon } from "@phosphor-icons/react"
import { openSearch, useGoTo } from "@/components/search-command"
import { searchCatalog } from "@/lib/catalog"

const KIND = { subject: "Subject", topic: "Topic", subtopic: "Subtopic", lesson: "Lesson" }
const TRY = ["AES", "license", "TLS", "modular", "Fourier"]

export function Search() {
  const [q, setQ] = useState("")
  const [act, setAct] = useState(0)
  const goTo = useGoTo()
  const id = useId()
  const results = searchCatalog(q, 6)
  const open = q.trim() !== ""
  const opt = (i: number) => `${id}-o${i}`

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" && results.length) { e.preventDefault(); setAct((act + 1) % results.length) }
    else if (e.key === "ArrowUp" && results.length) { e.preventDefault(); setAct((act - 1 + results.length) % results.length) }
    else if (e.key === "Enter" && results[act]) { e.preventDefault(); goTo(results[act]) }
    else if (e.key === "Escape") { setQ(""); setAct(0) }
  }

  return (
    <div className="cw-search" role="search">
      <div className="cw-field cw-plate">
        <MagnifyingGlassIcon size={24} aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-label="Search every subject, topic and lesson"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && results[act] ? opt(act) : undefined}
          placeholder="Search: how does AES work?"
          autoComplete="off"
          spellCheck={false}
          value={q}
          onChange={(e) => { setQ(e.target.value); setAct(0) }}
          onKeyDown={onKey}
        />
        <kbd className="cw-kbd" aria-hidden>/</kbd>
      </div>
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label="Search results" className="cw-results cw-plate">
          {results.map((r, i) => (
            <li
              key={r.id}
              id={opt(i)}
              role="option"
              aria-selected={i === act}
              className="cw-opt"
              onMouseEnter={() => setAct(i)}
              onMouseDown={(e) => { e.preventDefault(); goTo(r) }}
            >
              <span className="cw-tag">{KIND[r.kind]}</span>
              <span>
                <b>{r.title}</b>
                {r.path.length > 0 && <span className="cw-muted"> · {r.path.join(" / ")}</span>}
              </span>
            </li>
          ))}
          {!results.length && <li className="cw-opt" style={{ gridTemplateColumns: "1fr" }}>Nothing matches “{q}”. Try a shorter word.</li>}
        </ul>
      )}
      <p className="sr-only" role="status" aria-live="polite">{open ? `${results.length} results` : ""}</p>
      <div className="cw-hints">
        <span>
          <kbd className="cw-kbd">⌘K</kbd> <kbd className="cw-kbd">Ctrl K</kbd> or <kbd className="cw-kbd">/</kbd> opens search anywhere.
        </span>
        <button type="button" className="cw-ghost" onClick={() => openSearch(q)}>Open palette</button>
      </div>
      {!open && (
        <div className="cw-hints" aria-label="Example searches">
          Try
          {TRY.map((t) => (
            <button key={t} type="button" className="cw-chip" onClick={() => { setQ(t); setAct(0) }}>{t}</button>
          ))}
        </div>
      )}
    </div>
  )
}
