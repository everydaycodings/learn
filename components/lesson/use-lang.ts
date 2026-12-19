"use client"

import { useCallback, useSyncExternalStore } from "react"
import type { LangId } from "@/lib/lesson-types"

const KEY = "learn:lang"
const EVENT = "learn:lang-change"

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener("storage", cb)
  }
}

function read(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null // storage blocked: choice just isn't remembered
  }
}

/** The reader's language, shared by every code block on the page and remembered across lessons.
 *  Server and first paint use available[0]; a stored choice that this lesson lacks is ignored. */
export function useLang(available: LangId[]): [LangId, (l: LangId) => void] {
  const stored = useSyncExternalStore(subscribe, read, () => null)
  const lang = available.find((l) => l === stored) ?? available[0]
  const set = useCallback((l: LangId) => {
    try {
      localStorage.setItem(KEY, l)
    } catch {}
    window.dispatchEvent(new Event(EVENT))
  }, [])
  return [lang, set]
}
