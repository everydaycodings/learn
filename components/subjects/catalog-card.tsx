import Link from "next/link"
import { SubjectMotif } from "./motif"

type Props = {
  href: string
  slug: string // picks the illustration
  title: string
  blurb?: string
  contents: string[] // names of what's inside (topics or subtopics)
  lessons: number
  style?: React.CSSProperties // accent variables from identity.ts
}

/** One card in a catalog grid: used for subjects, topics and subtopics. */
export function CatalogCard({ href, slug, title, blurb, contents, lessons, style }: Props) {
  return (
    <li className="subj" style={style}>
      <Link href={href} className="s-card">
        <span className="s-card-art">
          <SubjectMotif slug={slug} />
        </span>
        <span className="s-card-body">
          <span className="s-card-title">{title}</span>
          {blurb && <span className="s-card-blurb">{blurb}</span>}
          {contents.length > 0 && <span className="s-card-topics">{contents.join(", ")}</span>}
          <span className="s-card-count num">{lessons === 0 ? "Coming soon" : `${lessons} ${lessons === 1 ? "lesson" : "lessons"}`}</span>
        </span>
      </Link>
    </li>
  )
}
