"use client"

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react"
import { answerReview, useReviewState } from "@/hooks/use-review"
import { dueIds, nextDue } from "@/lib/review"
import { subjectStyle } from "@/components/subjects/identity"
import type { DueQuestion } from "./questions"
import "@/components/lesson/ui.css"
import "@/components/lesson/lesson.css"
import "./review.css"

const useMounted = () => useSyncExternalStore(() => () => {}, () => true, () => false)

function when(day: string, now: Date) {
  const [y, m, d] = day.split("-").map(Number)
  const days = Math.round((new Date(y, m - 1, d).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5)
  return days === 1 ? "tomorrow" : `on ${new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}`
}

export function ReviewSession({ questions }: { questions: DueQuestion[] }) {
  const ready = useMounted()
  const state = useReviewState()
  const [queue, setQueue] = useState<DueQuestion[] | null>(null) // snapshot at session start: answering must not reshuffle it
  const [at, setAt] = useState(0)
  const [right, setRight] = useState(0)

  if (ready && queue === null) {
    const byId = new Map(questions.map((q) => [q.id, q]))
    setQueue(dueIds(state, new Date()).flatMap((id) => byId.get(id) ?? []))
  }

  return (
    <div className="lesson rv">
      <div className="rv-wrap">
        <h1>Review</h1>
        {queue === null ? (
          <p className="u-cap">Looking for questions…</p>
        ) : at < queue.length ? (
          <Question key={queue[at].id} q={queue[at]} at={at} total={queue.length} last={at === queue.length - 1} onNext={(ok) => { setRight(right + (ok ? 1 : 0)); setAt(at + 1) }} />
        ) : (
          <Rest total={queue.length} right={right} next={nextDue(Object.fromEntries(Object.entries(state).filter(([id]) => questions.some((q) => q.id === id))), new Date())} />
        )}
      </div>
    </div>
  )
}

function Question({ q, at, total, last, onNext }: { q: DueQuestion; at: number; total: number; last: boolean; onNext: (ok: boolean) => void }) {
  const name = useId()
  const [picked, setPicked] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  const head = useRef<HTMLParagraphElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const ok = picked === q.answer

  useEffect(() => { if (at > 0) head.current?.focus() }, [at])
  useEffect(() => { if (done) next.current?.focus() }, [done])

  const check = (e: React.FormEvent) => {
    e.preventDefault()
    if (picked === null) return
    answerReview(q.id, ok)
    setDone(true)
  }

  return (
    <div className="subj" style={subjectStyle(q.subject)}>
      <p ref={head} tabIndex={-1} className="rv-count u-cap">Question {at + 1} of {total} · {q.lesson}, {q.level}</p>
      <form className="u-panel l-check" onSubmit={check}>
        <fieldset>
          <legend>{q.question}</legend>
          {q.options.map((o, i) => (
            <label key={i} className={done && i === q.answer ? "is-right" : done && i === picked ? "is-wrong" : undefined}>
              <input type="radio" name={name} value={i} checked={picked === i} disabled={done} onChange={() => setPicked(i)} />
              <span>{o}</span>
            </label>
          ))}
        </fieldset>
        <div className="l-check-foot">
          {!done && <button type="submit" className="u-btn" disabled={picked === null}>Check answer</button>}
          <div role="status" className="l-check-result">
            {done && (
              <>
                <p className={ok ? "is-right" : "is-wrong"}>
                  {ok ? <CheckCircleIcon size={20} weight="fill" aria-hidden /> : <XCircleIcon size={20} weight="fill" aria-hidden />}
                  {ok ? "Correct." : "Not this time. It will come back tomorrow."}
                </p>
                <p className="u-why rv-why">{q.why}</p>
              </>
            )}
          </div>
        </div>
        {done && (
          <div className="rv-actions">
            <button ref={next} type="button" className="u-btn" onClick={() => onNext(ok)}>{last ? "Finish" : "Next question"}</button>
            <Link href={q.href} className="u-link">Back to the lesson</Link>
          </div>
        )}
      </form>
    </div>
  )
}

function Rest({ total, right, next }: { total: number; right: number; next: string | null }) {
  const later = next ? `The next one is due ${when(next, new Date())}.` : ""
  return (
    <div className="u-panel rv-rest" role="status">
      {total > 0 ? (
        <>
          <h2>That is all for now.</h2>
          <p className="u-why">{right} of {total} right. {total - right > 0 ? `The ${total - right === 1 ? "one" : "ones"} you missed will come back tomorrow. ` : ""}{later}</p>
        </>
      ) : (
        <>
          <h2>Nothing to review right now.</h2>
          <p className="u-why">
            When you finish a level in a lesson, its questions come back here a day later, then after 3 days and after 7.{" "}
            {later || "Nothing is scheduled yet."}
          </p>
        </>
      )}
      <Link href="/" className="u-link">Back to the home page</Link>
    </div>
  )
}
