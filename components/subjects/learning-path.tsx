import Link from "next/link"
import { EntryLink } from "@/components/home/entry-link"
import type { Entry, Topic } from "@/lib/catalog"
import { writtenLesson } from "@/lib/lessons"
import { PathDone } from "./path-done"

/** Every lesson of a topic in the order to read them: subtopics are numbered parts, lessons are rows counted through the whole topic. */
export function LearningPath({ topic, base, lessons }: { topic: Topic; base: string; lessons: Entry[] }) {
  return (
    <ol className="sj-path">
      {topic.subtopics.map((st, i) => (
        <li key={st.slug} className="sj-part">
          <div className="sj-part-head">
            <span className="sj-part-n num">Part {i + 1}</span>
            <h3><Link href={`${base}/${st.slug}`}>{st.title}</Link></h3>
            {st.blurb && <p>{st.blurb}</p>}
          </div>
          <ol className="sj-steps">
            {lessons.map((e, n) => e.id.split("/")[2] === st.slug && (
              <li key={e.id}>
                <EntryLink entry={e} className="sj-step">
                  <span className="sj-step-n num" aria-hidden>{n + 1}</span>
                  <span>{e.title}</span>
                  <span className="sj-step-min num"><PathDone id={e.id} />{writtenLesson(e.id) ? `${e.lesson!.minutes} min` : "Coming soon"}</span>
                </EntryLink>
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ol>
  )
}
