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

// Completed lessons: a set of ids in localStorage.
const DONE_KEY = "learn:done"
const DONE_EVENT = "learn:done-change"

function readDone(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]")
  } catch {
    return []
  }
}

/** Mark a lesson complete or not. */
export function setCompleted(id: string, done: boolean) {
  try {
    const rest = readDone().filter((x) => x !== id)
    localStorage.setItem(DONE_KEY, JSON.stringify(done ? [...rest, id] : rest))
    window.dispatchEvent(new Event(DONE_EVENT))
  } catch {
    // storage blocked: completion just isn't remembered
  }
}

function subscribeDone(cb: () => void) {
  window.addEventListener(DONE_EVENT, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(DONE_EVENT, cb)
    window.removeEventListener("storage", cb)
  }
}

/** Whether this lesson is marked complete; false on the server. */
export function useCompleted(id: string): boolean {
  return useSyncExternalStore(subscribeDone, () => readDone().includes(id), () => false)
}

// Finished levels: ids "<lessonId>#<levelId>" in localStorage, same pattern as learn:done.
const LEVELS_KEY = "learn:levels"
const LEVELS_EVENT = "learn:levels-change"

function readLevels(): string[] {
  try {
    return JSON.parse(localStorage.getItem(LEVELS_KEY) ?? "[]")
  } catch {
    return []
  }
}

/** Mark a level (id "<lessonId>#<levelId>") finished or not. */
export function setLevelFinished(id: string, done: boolean) {
  try {
    const rest = readLevels().filter((x) => x !== id)
    localStorage.setItem(LEVELS_KEY, JSON.stringify(done ? [...rest, id] : rest))
    window.dispatchEvent(new Event(LEVELS_EVENT))
  } catch {
    // storage blocked: the mark just isn't remembered
  }
}

function subscribeLevels(cb: () => void) {
  window.addEventListener(LEVELS_EVENT, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(LEVELS_EVENT, cb)
    window.removeEventListener("storage", cb)
  }
}

/** Whether this level is marked finished; false on the server. */
export function useLevelFinished(id: string): boolean {
  return useSyncExternalStore(subscribeLevels, () => readLevels().includes(id), () => false)
}
