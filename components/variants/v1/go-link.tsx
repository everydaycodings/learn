"use client"

import Link from "next/link"
import { useGoTo } from "@/components/search-command"
import type { Entry } from "@/lib/catalog"

/** Link that records lesson visits (for "continue learning") but keeps modified clicks native. */
export function GoLink({ e, className, style, title, children }: { e: Entry; className?: string; style?: React.CSSProperties; title?: string; children: React.ReactNode }) {
  const go = useGoTo()
  return (
    <Link
      href={e.href}
      className={className}
      style={style}
      title={title}
      onClick={(ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return
        ev.preventDefault()
        go(e)
      }}
    >
      {children}
    </Link>
  )
}

export function LessonRow({ e }: { e: Entry }) {
  const l = e.lesson!
  return (
    <GoLink e={e} className="nb-lrow">
      <span className="nb-lrow-title">{e.title}</span>
      <span className="nb-lrow-min">{l.minutes} min</span>
      <span className="nb-lrow-sub">{e.path.join(" / ")}</span>
      <span className="nb-lrow-langs">{l.langs.join(" · ")}</span>
    </GoLink>
  )
}
