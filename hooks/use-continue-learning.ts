"use client"

import { useSyncExternalStore } from "react"
import { entries, type Entry } from "@/lib/catalog"

const KEY = "learn:recent"
const EVENT = "learn:recent-change"

/** Remember a visited lesson id (most recent first, max 5). Call before navigating. */
export function recordVisit(id: string) {
  try {
    const ids = [id, ...read().filter((x) => x !== id)].slice(0, 5)
    localStorage.setItem(KEY, JSON.stringify(ids))
    window.dispatchEvent(new Event(EVENT))
  } catch {
    // storage blocked (private mode): progress just isn't remembered
  }
}

function read(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]")
  } catch {
    return []
  }
}

let cache: { raw: string | null; value: Entry[] } = { raw: null, value: [] }
function snapshot(): Entry[] {
  const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY)
  if (raw !== cache.raw) {
    const ids = read()
    cache = { raw, value: ids.map((id) => entries.find((e) => e.id === id)).filter((e): e is Entry => !!e) }
  }
  return cache.value
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener("storage", cb)
  }
}

const empty: Entry[] = []

/** Recently visited lessons; empty on the server and when nothing is stored. */
export function useContinueLearning(): Entry[] {
  return useSyncExternalStore(subscribe, snapshot, () => empty)
}
