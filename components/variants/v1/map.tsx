import { entries, subjects, type Entry } from "@/lib/catalog"
import { GoLink } from "./go-link"

// Column x/width in grid cells; one cell of gutter between columns carries the connectors.
const COLS = [
  { x: 0, w: 6 },
  { x: 7, w: 7 },
  { x: 15, w: 6 },
  { x: 22, w: 12 },
]
const WIDTH = 34
const CAPTIONS = ["Subject", "Topic", "Subtopic", "Lesson"]

type T = { id: string; kids: T[] }
const tree: T[] = subjects.map((s) => ({
  id: s.slug,
  kids: s.topics.map((t) => ({
    id: `${s.slug}/${t.slug}`,
    kids: t.subtopics.map((st) => ({
      id: `${s.slug}/${t.slug}/${st.slug}`,
      kids: st.lessons.map((l) => ({ id: `${s.slug}/${t.slug}/${st.slug}/${l.slug}`, kids: [] })),
    })),
  })),
}))

function layout() {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const nodes: { e: Entry; depth: number; row: number }[] = []
  let d = ""
  let row = 1 // row 0 holds the column captions
  const walk = (n: T, depth: number): number => {
    const r = row
    nodes.push({ e: byId.get(n.id)!, depth, row: r })
    if (!n.kids.length) {
      row++
      return r
    }
    const rows = n.kids.map((k) => walk(k, depth + 1)) // first child shares the parent's row
    const xt = COLS[depth].x + COLS[depth].w + 0.5
    d += `M${COLS[depth].x + COLS[depth].w} ${r + 0.5}H${xt}`
    if (rows.length > 1) d += `M${xt} ${r + 0.5}V${rows[rows.length - 1] + 0.5}`
    for (const cr of rows) d += `M${xt} ${cr + 0.5}H${COLS[depth + 1].x}`
    return r
  }
  for (const s of tree) {
    walk(s, 0)
    row++ // blank line between subjects
  }
  return { nodes, d, rows: row - 1 }
}

export function KnowledgeMap() {
  const { nodes, d, rows } = layout()
  const cell = (n: number) => `calc(${n} * var(--c))`
  return (
    <section aria-labelledby="nb-map-h" className="nb-sec">
      <h2 id="nb-map-h">How it all connects</h2>
      <p className="nb-lede">Subjects branch into topics, subtopics and finally lessons. Every box is a link.</p>
      <div className="nb-map" tabIndex={0} role="region" aria-label="Knowledge map. Scrolls sideways on narrow screens.">
        <div className="nb-map-in" style={{ width: cell(WIDTH), height: cell(rows) }}>
          <svg viewBox={`0 0 ${WIDTH} ${rows}`} preserveAspectRatio="none" aria-hidden width="100%" height="100%">
            <path d={d} />
          </svg>
          {COLS.map((c, i) => (
            <span key={i} className="nb-cap" aria-hidden style={{ left: cell(c.x), width: cell(c.w) }}>{CAPTIONS[i]}</span>
          ))}
          {nodes.map(({ e, depth, row }) => (
            <GoLink
              key={e.id}
              e={e}
              title={e.title}
              className={`nb-node nb-node--${depth}`}
              style={{ left: cell(COLS[depth].x), top: cell(row), width: cell(COLS[depth].w) }}
            >
              {e.title}
            </GoLink>
          ))}
        </div>
      </div>
    </section>
  )
}
