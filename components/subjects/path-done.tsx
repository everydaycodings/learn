"use client"

import { CheckCircleIcon } from "@phosphor-icons/react"
import { useCompleted } from "@/hooks/use-continue-learning"

/** A tick beside a lesson the reader has marked complete. */
export function PathDone({ id }: { id: string }) {
  return useCompleted(id) ? <CheckCircleIcon size={18} weight="fill" role="img" aria-label="Completed" /> : null
}
