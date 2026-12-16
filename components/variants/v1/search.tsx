"use client"

import * as React from "react"
import { latestLessons, searchCatalog } from "@/lib/catalog"
import { openSearch, useGoTo } from "@/components/search-command"

const KIND = { subject: "Subject", topic: "Topic", subtopic: "Subtopic", lesson: "Lesson" } as const

export function Search() {
  const [q, setQ] = React.useState("")
  const [active, setActive] = React.useState(0)
  const results = React.useMemo(() => searchCatalog(q, 6), [q])
  const goTo = useGoTo()
  const id = React.useId()
  const has = q.trim().length > 0

  const onKeyDown = (e: React.KeyboardEvent) => {
    const n = results.length
    if (e.key === "ArrowDown" && n) {
      e.preventDefault()
      setActive((a) => (a + 1) % n)
    } else if (e.key === "ArrowUp" && n) {
      e.preventDefault()
      setActive((a) => (a - 1 + n) % n)
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault()
      goTo(results[active])
    } else if (e.key === "Escape" && q) {
      e.preventDefault()
      setQ("")
    }
  }

  return (
    <div className="nb-search">
      <label htmlFor={`${id}-q`} className="nb-sr">Search subjects, topics and lessons</label>
      <input
        id={`${id}-q`}
        className="nb-q"
        type="text"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={results.length ? `${id}-o${active}` : undefined}
        placeholder="What do you want to understand today?"
        autoComplete="off"
        spellCheck={false}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
      />
      <p className="nb-sr" role="status">
        {has ? `${results.length} ${results.length === 1 ? "entry" : "entries"} found` : ""}
      </p>
      {results.length > 0 && (
        <ul id={`${id}-list`} role="listbox" aria-label="Search results" className="nb-results">
          {results.map((e, i) => (
            <li
              key={e.id}
              id={`${id}-o${i}`}
              role="option"
              aria-selected={i === active}
              className="nb-opt"
              style={{ "--i": i } as React.CSSProperties}
              onMouseEnter={() => setActive(i)}
              onClick={() => goTo(e)}
            >
              <span className="nb-opt-title">{e.title}</span>
              <span className="nb-opt-meta">{e.lesson ? `${e.lesson.minutes} min` : KIND[e.kind]}</span>
              <span className="nb-opt-path">{[KIND[e.kind], ...e.path].join(" / ")}</span>
            </li>
          ))}
        </ul>
      )}
      {has && results.length === 0 && (
        <p className="nb-empty">Nothing in the notebook matches “{q}”. Try a shorter word, or browse the subjects below.</p>
      )}
      {!has && (
        <p className="nb-hint">
          Try{" "}
          {latestLessons.slice(0, 3).map((l, i) => (
            <React.Fragment key={l.id}>
              {i > 0 && ", "}
              <button type="button" className="nb-linkbtn" onClick={() => setQ(l.title)}>{l.title}</button>
            </React.Fragment>
          ))}
          .
        </p>
      )}
      <p className="nb-hint">
        Press <kbd>/</kbd> or <kbd>⌘K</kbd> (<kbd>Ctrl K</kbd>) anywhere to open the full palette,{" "}
        <button type="button" className="nb-linkbtn" onClick={() => openSearch(q)}>or open it now</button>.
      </p>
    </div>
  )
}
