"use client"

import { useEffect } from "react"
import { CheckCircleIcon, CircleIcon } from "@phosphor-icons/react"
import { recordVisit, setCompleted, useCompleted } from "@/hooks/use-continue-learning"

/** Records the visit for "continue learning" and offers the mark-complete toggle. */
export function CompleteToggle({ id }: { id: string }) {
  const done = useCompleted(id)
  useEffect(() => recordVisit(id), [id])
  return (
    <button type="button" className="u-btn-quiet l-done" aria-pressed={done} onClick={() => setCompleted(id, !done)}>
      {done ? <CheckCircleIcon size={22} weight="fill" aria-hidden /> : <CircleIcon size={22} aria-hidden />}
      {done ? "Completed" : "Mark as complete"}
    </button>
  )
}
