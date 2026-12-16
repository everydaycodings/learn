"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { XIcon, ArrowUpRightIcon } from "@phosphor-icons/react"
import { entries, type Entry } from "@/lib/catalog"
import { recordVisit } from "@/hooks/use-continue-learning"
import { datum, datumLabel, hueOf, iconFor, kids, numberOf, symbolOf } from "./data"

const vars = (e: Entry) => ({ "--h": hueOf(e.subject.slug), viewTransitionName: `t${numberOf(e.id)}` }) as React.CSSProperties

function Outline({ e }: { e: Entry }) {
  const ks = kids(e)
  if (!ks.length) return null
  return (
    <ul className="pt-ol">
      {ks.map((k) => (
        <li key={k.id}>
          {k.lesson ? (
            <Link href={k.href} className="pt-ol-lesson" onClick={() => recordVisit(k.id)}>
              <span>{k.title}</span>
              <span className="pt-mono">{k.lesson.minutes}m</span>
            </Link>
          ) : (
            <>
              <Link href={k.href} className="pt-ol-head" data-kind={k.kind}>{k.title}</Link>
              <Outline e={k} />
            </>
          )}
        </li>
      ))}
    </ul>
  )
}

function Card({ e, onClose }: { e: Entry; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => close.current?.focus({ preventScroll: true }), [])
  return (
    <li className="pt-cell pt-card" data-kind={e.kind} style={vars(e)}>
      <section aria-labelledby={`card-${numberOf(e.id)}`}>
        <header>
          <div className="pt-card-sym" aria-hidden>
            <span className="pt-mono">{numberOf(e.id)}</span>
            <b>{symbolOf(e.id)}</b>
          </div>
          <div>
            <h3 id={`card-${numberOf(e.id)}`}>{e.title}</h3>
            <p className="pt-card-path">{[...e.path, e.kind].join(" / ")}</p>
          </div>
          <button ref={close} type="button" className="pt-close" onClick={onClose} aria-label={`Collapse ${e.title}`}>
            <XIcon weight="bold" />
          </button>
        </header>
        {e.summary && <p className="pt-card-sum">{e.summary}</p>}
        {e.lesson && (
          <p className="pt-mono pt-card-meta">{e.lesson.minutes} min · {e.lesson.langs.join(" ")}</p>
        )}
        <Outline e={e} />
        <Link href={e.href} className="pt-open" onClick={() => e.lesson && recordVisit(e.id)}>
          Open {e.kind === "lesson" ? "lesson" : "page"} <ArrowUpRightIcon weight="bold" aria-hidden />
        </Link>
      </section>
    </li>
  )
}

export function Table({ hits, fam, openId, onOpen }: { hits: Set<string> | null; fam: string | null; openId: string | null; onOpen: (id: string | null) => void }) {
  const prev = useRef<string | null>(null)
  useEffect(() => {
    if (prev.current && !openId) document.getElementById("tile-" + prev.current)?.focus({ preventScroll: true })
    prev.current = openId
  }, [openId])

  return (
    <ul className="pt-grid">
      {entries.map((e) => {
        if (e.id === openId) return <Card key={e.id} e={e} onClose={() => onOpen(null)} />
        const Icon = e.kind === "subject" ? iconFor(e.subject.icon) : null
        const dim = (hits && !hits.has(e.id)) || (fam && fam !== e.subject.slug)
        return (
          <li key={e.id} className="pt-cell" data-kind={e.kind} data-dim={dim ? "" : undefined} data-hit={hits?.has(e.id) ? "" : undefined} style={vars(e)}>
            <button
              id={"tile-" + e.id}
              type="button"
              className="pt-tile"
              aria-expanded={false}
              aria-label={`${e.title}, ${e.kind}, element ${numberOf(e.id)}, ${datumLabel(e)}. Expand`}
              onClick={() => onOpen(e.id)}
            >
              <span className="pt-num pt-mono" aria-hidden>{numberOf(e.id)}</span>
              <span className="pt-datum pt-mono" aria-hidden>{datum(e)}</span>
              <span className="pt-sym" aria-hidden>{symbolOf(e.id)}</span>
              <span className="pt-name" aria-hidden>{e.title}</span>
              {Icon && <Icon className="pt-ico" weight="bold" aria-hidden />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
