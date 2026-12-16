import type { Icon } from "@phosphor-icons/react"
import Link from "next/link"
import { SubjectMotif } from "./motif"

type Props = {
  href: string
  slug: string // picks the illustration
  title: string
  blurb?: string
  contents: string[] // names of what's inside (topics or subtopics)
  lessons: number
  icon?: Icon // shown instead of the illustration
  style?: React.CSSProperties // accent variables from identity.ts
}

/** One card in a catalog grid: used for subjects, topics and subtopics. */
export function CatalogCard({ href, slug, title, blurb, contents, lessons, icon: CardIcon, style }: Props) {
  return (
    <li className="subj" style={style}>
      <Link href={href} className="s-card">
        {CardIcon ? (
          <span className="s-card-art s-card-icon">
            <CardIcon weight="duotone" aria-hidden />
          </span>
        ) : (
          <span className="s-card-art">
            <SubjectMotif slug={slug} />
          </span>
        )}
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
