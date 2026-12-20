"use client"
// A Merkle tree drawn with the root on the left and the leaves in a column on the right, so it stays readable on a phone.
// Roles are shown by outline and fill, never by colour alone, and a legend names each one.
import type { ReactNode } from "react"
import { short, type TNode } from "@/lib/merkle"
import "./merkle.css"

export type Role = "hold" | "sib" | "calc" | "changed" | "old" | "fake" | "dim"
export type Roles = Record<string, Role>

const BW = 60 // box width
const BH = 26
const GAP = 26
const ROW = 36
const LABEL = 58 // room for a file name
const PAD = 3

type Placed = { n: TNode; col: number; row: number }

function place(root: TNode): { nodes: Placed[]; rows: number } {
  const nodes: Placed[] = []
  let next = 0
  const go = (n: TNode): number => {
    const row = n.kids ? (go(n.kids[0]) + go(n.kids[1])) / 2 : next++
    nodes.push({ n, col: root.height - n.height, row })
    return row
  }
  go(root)
  return { nodes, rows: next }
}

/** The leaves of a drawn tree, in order. */
export const leavesOf = (n: TNode): TNode[] => (n.kids ? [...leavesOf(n.kids[0]), ...leavesOf(n.kids[1])] : [n])

/** For the leaf at `index`: the leaf, the siblings a proof carries, and the nodes the verifier computes on the way up. */
export function proofRoles(root: TNode, index: number): Roles {
  const roles: Roles = {}
  const go = (n: TNode): boolean => {
    if (!n.kids) return n.lo === index
    const [l, r] = n.kids
    const inL = go(l)
    const inR = !inL && go(r)
    if (inL || inR) {
      roles[(inL ? r : l).key] = "sib"
      roles[n.key] = "calc"
      return true
    }
    return false
  }
  go(root)
  roles[leavesOf(root)[index].key] = "hold"
  return roles
}

export function TreeFigure({ root, roles = {}, files, label, legend, caption, compact, labelWidth = LABEL }: {
  root: TNode
  roles?: Roles
  files?: string[] // one name per leaf, in order
  label: string // what the picture says, for screen readers
  legend?: [Role, string][]
  caption?: ReactNode
  compact?: boolean
  labelWidth?: number // width kept for the file names
}) {
  const { nodes, rows } = place(root)
  const row = compact ? 30 : ROW
  const cols = root.height + 1
  const w = PAD * 2 + cols * BW + (cols - 1) * GAP + (files ? labelWidth : 0)
  const h = PAD * 2 + (rows - 1) * row + BH + 10
  const px = (col: number) => PAD + col * (BW + GAP)
  const py = (r: number) => PAD + 10 + r * row
  const at = new Map(nodes.map((p) => [p.n.key, p]))
  const leaves = leavesOf(root)
  return (
    <figure className="mk-fig">
      <svg className="mk-tree" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} style={{ maxWidth: `${Math.round(w * 1.4)}px` }}>
        {nodes.filter((p) => p.n.kids).map((p) =>
          p.n.kids!.map((k) => {
            const c = at.get(k.key)!
            const x1 = px(p.col) + BW
            const y1 = py(p.row) + BH / 2
            const x2 = px(c.col)
            const y2 = py(c.row) + BH / 2
            const mid = x1 + GAP / 2
            return <path key={`${p.n.key}>${k.key}`} className={`mk-link${roles[k.key] === "dim" || roles[p.n.key] === "dim" ? " is-dim" : ""}`} d={`M${x1} ${y1}H${mid}V${y2}H${x2}`} />
          }),
        )}
        {nodes.map((p) => (
          <g key={p.n.key} className={`mk-n${roles[p.n.key] ? ` mk-n--${roles[p.n.key]}` : ""}${p.n.copy ? " is-copy" : ""}`}>
            <rect x={px(p.col)} y={py(p.row)} width={BW} height={BH} rx={4} />
            <text x={px(p.col) + BW / 2} y={py(p.row) + BH / 2 + 4.5} textAnchor="middle">{short(p.n.hash)}</text>
          </g>
        ))}
        <text className="mk-rootlabel" x={px(0)} y={py(at.get(root.key)!.row) - 4}>root</text>
        {files && leaves.map((l, i) => (
          <text key={l.key} className={`mk-file${roles[l.key] === "dim" ? " is-dim" : ""}`} x={px(cols - 1) + BW + 8} y={py(at.get(l.key)!.row) + BH / 2 + 4.5}>{files[i]}</text>
        ))}
      </svg>
      {legend && (
        <ul className="mk-legend" aria-label="Key to the drawing">
          {legend.map(([r, text]) => (
            <li key={r}><svg viewBox="0 0 28 16" aria-hidden className={`mk-sw mk-n--${r}`}><rect x="1.5" y="1.5" width="25" height="13" rx="3" /></svg><span>{text}</span></li>
          ))}
        </ul>
      )}
      {caption && <figcaption className="u-cap">{caption}</figcaption>}
    </figure>
  )
}
