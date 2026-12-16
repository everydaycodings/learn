"use client"

import Link from "next/link"
import { useGoTo } from "@/components/search-command"
import type { Entry } from "@/lib/catalog"

/** Link that records lesson visits (for "continue learning") before navigating. */
export function GoLink({ entry, className, children }: { entry: Entry; className?: string; children: React.ReactNode }) {
  const goTo = useGoTo()
  return (
    <Link
      href={entry.href}
      className={className}
      onClick={(e) => {
        if (entry.kind !== "lesson" || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        goTo(entry)
      }}
    >
      {children}
    </Link>
  )
}
