"use client"

import Link from "next/link"
import { recordVisit } from "@/hooks/use-continue-learning"
import type { Entry } from "@/lib/catalog"

/** Link to a catalog entry; lessons are remembered for "continue learning". */
export function EntryLink({ entry, className, children }: { entry: Entry; className?: string; children: React.ReactNode }) {
  return (
    <Link href={entry.href} className={className} onClick={() => entry.kind === "lesson" && recordVisit(entry.id)}>
      {children}
    </Link>
  )
}
