"use client"

import { useSyncExternalStore } from "react"
import { answer, parse, schedule, type ReviewState } from "@/lib/review"

const KEY = "learn:review"
const EVENT = "learn:review-change"

function write(update: (s: ReviewState) => ReviewState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(update(parse(localStorage.getItem(KEY)))))
    window.dispatchEvent(new Event(EVENT))
  } catch {
    // storage blocked (private mode): review just isn't remembered
  }
}

/** Schedule questions (site-wide ids from reviewId) after their level is finished. Already scheduled ids are left alone. */
export function scheduleReview(ids: string[]) {
  write((s) => schedule(s, ids, new Date()))
}

/** Record one review answer. */
export function answerReview(id: string, correct: boolean) {
  write((s) => answer(s, id, correct, new Date()))
}

let cache: { raw: string | null; value: ReviewState } = { raw: null, value: {} }
function snapshot(): ReviewState {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    // blocked: behave as empty
  }
  if (raw !== cache.raw) cache = { raw, value: parse(raw) }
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

const empty: ReviewState = {}

/** Everything scheduled; empty on the server and when nothing is stored. */
export function useReviewState(): ReviewState {
  return useSyncExternalStore(subscribe, snapshot, () => empty)
}
