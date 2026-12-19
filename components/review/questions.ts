import { entries } from "@/lib/catalog"
import { lessonRegistry } from "@/lib/lessons"
import { reviewId, type ReviewQuestion } from "@/lib/lesson-types"

export type DueQuestion = ReviewQuestion & { id: string; lesson: string; href: string; level: string; subject: string }

/** Every review question that exists, keyed by its stored id. Server only: pulls in the lesson registry. */
export function allReviewQuestions(): DueQuestion[] {
  return Object.entries(lessonRegistry).flatMap(([lessonId, def]) => {
    const entry = entries.find((e) => e.id === lessonId)
    if (!entry) return []
    return (def.meta.levels ?? []).flatMap((lv) =>
      lv.review.map((q) => ({ ...q, id: reviewId(lessonId, lv.id, q.id), lesson: entry.title, href: `${entry.href}#level-${lv.id}`, level: lv.title, subject: entry.subject.slug })),
    )
  })
}
