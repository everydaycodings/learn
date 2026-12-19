"use client"

import { Fragment, useEffect, useId, useRef, useState } from "react"
import { ArrowSquareOut, Check, DownloadSimple, Copy, SealCheck, Warning } from "@phosphor-icons/react"
import type { CodeListing, LangId } from "@/lib/lesson-types"
import { useLang } from "./use-lang"
import "./code-theme.css"
import "./code-block.css"

const LABEL: Record<LangId, string> = { python: "Python", c: "C", rust: "Rust", go: "Go", ts: "TypeScript" }

type Props = {
  listings: CodeListing[]
  activeRegion?: string | null // highlighted and scrolled into view
  checkedLabel?: string // what "verified" means for these listings
}

export function CodeBlock({ listings, activeRegion, checkedLabel = "Checked against FIPS-197" }: Props) {
  const uid = useId()
  const [lang, setLang] = useLang(listings.map((l) => l.lang))
  const listing = listings.find((l) => l.lang === lang) ?? listings[0]
  const [open, setOpen] = useState<{ lang: LangId; line: number } | null>(null) // line whose explanation is unfolded
  const [copy, setCopy] = useState<"idle" | "done" | "fail">("idle")
  const pane = useRef<HTMLDivElement>(null)
  const sel = open?.lang === lang ? open.line : undefined
  const region = activeRegion ? listing.regions[activeRegion] : undefined

  // Bring the region into view inside the code pane only; never scroll the page.
  useEffect(() => {
    const el = pane.current
    const first = region && el?.querySelector<HTMLElement>(`[data-line="${region[0]}"]`)
    if (!el || !first) return
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
    // Centre the whole region in the pane (or show its start when it is taller than the pane).
    const last = el.querySelector<HTMLElement>(`[data-line="${region[1]}"]`) ?? first
    const span = last.getBoundingClientRect().bottom - first.getBoundingClientRect().top
    const top = el.scrollTop + first.getBoundingClientRect().top - el.getBoundingClientRect().top - Math.max(8, (el.clientHeight - span) / 2)
    el.scrollTo({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" })
  }, [region, lang])

  useEffect(() => {
    if (copy === "idle") return
    const t = setTimeout(() => setCopy("idle"), 2000)
    return () => clearTimeout(t)
  }, [copy])

  // The explanation unfolds under its line. If it would fall below the pane's edge, scroll the pane (not the page) to show it.
  useEffect(() => {
    const el = pane.current
    const note = sel && el?.querySelector<HTMLElement>(".cb-note")
    if (!el || !note) return
    const below = note.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom + 12
    if (below > 0) el.scrollTop += below
  }, [sel])

  const toggle = (line: number) => setOpen(sel === line ? null : { lang, line })

  function onTabKey(e: React.KeyboardEvent, i: number) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    const next = e.key === "Home" ? 0 : e.key === "End" ? listings.length - 1 : step !== undefined ? (i + step + listings.length) % listings.length : -1
    if (next < 0) return
    e.preventDefault()
    setLang(listings[next].lang)
    document.getElementById(`${uid}-tab-${listings[next].lang}`)?.focus()
  }

  async function copySource() {
    try {
      await navigator.clipboard.writeText(listing.source)
      setCopy("done")
    } catch {
      setCopy("fail")
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([listing.source], { type: "text/plain" }))
    const a = Object.assign(document.createElement("a"), { href: url, download: listing.filename })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="cb">
      <div className="cb-bar">
        <div role="tablist" aria-label="Language" className="cb-tabs">
          {listings.map((l, i) => (
            <button
              key={l.lang}
              id={`${uid}-tab-${l.lang}`}
              role="tab"
              type="button"
              aria-selected={l.lang === lang}
              aria-controls={`${uid}-panel`}
              tabIndex={l.lang === lang ? 0 : -1}
              onClick={() => setLang(l.lang)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {l.lang === "ts" && <span className="cb-short" aria-hidden>TS</span>}
              <span className={l.lang === "ts" ? "cb-long" : undefined}>{LABEL[l.lang]}</span>
            </button>
          ))}
        </div>
        <div className="cb-actions">
          <button type="button" onClick={copySource} aria-label="Copy code" data-state={copy}>
            {copy === "done" ? <Check size={16} /> : copy === "fail" ? <Warning size={16} /> : <Copy size={16} />}
            <span>{copy === "done" ? "Copied" : copy === "fail" ? "Couldn't copy" : "Copy"}</span>
          </button>
          <button type="button" onClick={download} aria-label={`Download ${listing.filename}`}>
            <DownloadSimple size={16} />
            <span>Download</span>
          </button>
        </div>
      </div>
      <div className="cb-meta">
        <span className="mono">{listing.filename}</span>
        {listing.playground && (
          <a className="cb-play" href={listing.playground} target="_blank" rel="noreferrer">
            Open in playground <ArrowSquareOut size={13} aria-hidden />
          </a>
        )}
        <span className={`cb-verify${listing.verified ? " ok" : ""}`}>
          {listing.verified ? <SealCheck size={14} weight="fill" /> : <Warning size={14} />}
          {listing.verified ? checkedLabel : "Not yet run locally"}
        </span>
      </div>
      <div ref={pane} className="cb-pane" role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${lang}`} tabIndex={0}>
        <div className="cb-code">
          {listing.lines.map((html, i) => {
            const n = i + 1
            const hasNote = n in listing.notes
            const cls = ["cb-line", region && n >= region[0] && n <= region[1] && "is-active", hasNote && "has-note", sel === n && "is-sel"]
            const props = hasNote
              ? {
                  role: "button" as const,
                  tabIndex: 0,
                  "aria-expanded": sel === n,
                  "aria-controls": sel === n ? `${uid}-note` : undefined,
                  onClick: () => toggle(n),
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      toggle(n)
                    } else if (e.key === "Escape") setOpen(null)
                  },
                }
              : {}
            return (
              <Fragment key={n}>
                <div data-line={n} className={cls.filter(Boolean).join(" ")} {...props}>
                  <span className="cb-no" aria-hidden>{n}</span>
                  <span className="cb-src" dangerouslySetInnerHTML={{ __html: html || " " }} />
                </div>
                {sel === n && <p className="cb-note" id={`${uid}-note`}>{listing.notes[n]}</p>}
              </Fragment>
            )
          })}
        </div>
      </div>
      <p className="cb-hint u-cap">Click a line with a dot to read what it does.</p>
    </div>
  )
}
