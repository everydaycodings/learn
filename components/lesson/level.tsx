"use client"

import { createContext, useContext } from "react"
import { CheckCircleIcon } from "@phosphor-icons/react"
import { setLevelFinished, useLevelFinished } from "@/hooks/use-continue-learning"
import { scheduleReview } from "@/hooks/use-review"
import "./level.css"

/** What a Level needs from meta.levels. Review questions travel as ids only, to keep the page data small. */
export type LevelInfo = { id: string; title: string; promise: string; minutes: number; learned: string[]; reviewIds: string[] }
const Ctx = createContext<{ lessonId: string; levels: LevelInfo[] } | null>(null)

export function LevelsProvider({ lessonId, levels, children }: { lessonId: string; levels: LevelInfo[]; children: React.ReactNode }) {
  return <Ctx.Provider value={{ lessonId, levels }}>{children}</Ctx.Provider>
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches

/** One rung of a lesson: a native disclosure, the first open, none locked. Wrap its h3 sections in it from lesson.mdx. */
export function Level({ id, children }: { id: string; children: React.ReactNode }) {
  const ctx = useContext(Ctx)
  const at = ctx?.levels.findIndex((l) => l.id === id) ?? -1
  const key = `${ctx?.lessonId}#${id}`
  const finished = useLevelFinished(key)
  if (!ctx || at < 0) return <>{children}</>
  const lv = ctx.levels[at]
  const next = ctx.levels[at + 1]

  const toggle = () => {
    setLevelFinished(key, !finished)
    if (!finished) scheduleReview(lv.reviewIds)
  }
  const goNext = () => {
    const d = document.getElementById(`level-${next.id}`)?.closest("details")
    const s = d?.querySelector("summary")
    if (!d || !s) return
    d.open = true
    s.focus({ preventScroll: true })
    s.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" })
  }

  return (
    // A #link or an early click can open a level before hydration; that difference is expected.
    <details className="l-level" open={at === 0} data-minutes={lv.minutes} suppressHydrationWarning>
      <summary>
        <span className="l-level-n" aria-hidden>{at + 1}</span>
        <span className="l-level-main">
          <h2 id={`level-${id}`}>{lv.title}</h2>
          <span className="l-level-promise">{lv.promise}</span>
        </span>
        <span className="l-level-meta">
          <span>{lv.minutes} min</span>
          {finished && <span className="l-level-done"><CheckCircleIcon size={18} weight="fill" aria-hidden /> Finished</span>}
        </span>
      </summary>
      <div className="l-level-body">
        {children}
        <aside className="u-panel l-level-end" aria-label="End of this level">
          <p className="l-level-stop">You can stop here</p>
          <ul>{lv.learned.map((t) => <li key={t}>{t}</li>)}</ul>
          <div className="l-level-act">
            <button type="button" className="u-btn-quiet" aria-pressed={finished} onClick={toggle}>{finished ? "Finished" : "Finish this level"}</button>
            {next && <button type="button" className="u-btn" onClick={goNext}>Continue to {next.title}</button>}
          </div>
        </aside>
      </div>
    </details>
  )
}
