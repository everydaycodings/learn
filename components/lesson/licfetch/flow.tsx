"use client"
// The six hops of a license fetch, drawn twice (wide and tall) with the same numbers; a container query picks one.
// stage 1..6 lights one hop and the hops before it; stage 7 shows them all.
import { data } from "./data"

export const STAGES = [
  "The CDM writes the license request. The page receives 232 bytes it cannot read.",
  "The page sends those bytes to the site's own backend, with the viewer's login.",
  "The backend checks the login, then forwards the bytes unread to the license server.",
  "The license server checks the certificate and the signature, then seals the content key for this one device.",
  "The response travels back through the backend and the page. The page cannot read this either.",
  "The page hands the response to the CDM. It checks it, opens it, and keeps the key inside.",
]

type Arrow = { n: number; x1: number; y1: number; x2: number; y2: number; stage: number }
type Box = { id: string; x: number; y: number; w: number; h: number; title: string; sub: string; tone: "data" | "key" | "plain"; stage?: number }

const WIDE = {
  vb: "0 0 700 220",
  phone: { x: 10, y: 28, w: 274, h: 150 },
  phoneLabel: { x: 24, y: 48 },
  boxes: [
    { id: "cdm", x: 24, y: 70, w: 108, h: 90, title: "CDM", sub: "keeps the key", tone: "key", stage: 6 },
    { id: "page", x: 162, y: 70, w: 108, h: 90, title: "Page", sub: "player code", tone: "plain" },
    { id: "backend", x: 330, y: 70, w: 130, h: 90, title: "Site backend", sub: "the proxy", tone: "plain" },
    { id: "server", x: 520, y: 70, w: 160, h: 90, title: "License server", sub: "license.example.com", tone: "data", stage: 4 },
  ] as Box[],
  arrows: [
    { n: 1, x1: 132, y1: 96, x2: 162, y2: 96, stage: 1 },
    { n: 2, x1: 270, y1: 96, x2: 330, y2: 96, stage: 2 },
    { n: 3, x1: 460, y1: 96, x2: 520, y2: 96, stage: 3 },
    { n: 5, x1: 520, y1: 134, x2: 460, y2: 134, stage: 5 },
    { n: 5, x1: 330, y1: 134, x2: 270, y2: 134, stage: 5 },
    { n: 6, x1: 162, y1: 134, x2: 132, y2: 134, stage: 6 },
  ] as Arrow[],
}
const TALL = {
  vb: "0 0 300 440",
  phone: { x: 10, y: 10, w: 280, h: 140 },
  phoneLabel: { x: 24, y: 30 },
  boxes: [
    { id: "cdm", x: 24, y: 46, w: 100, h: 90, title: "CDM", sub: "keeps the key", tone: "key", stage: 6 },
    { id: "page", x: 176, y: 46, w: 100, h: 90, title: "Page", sub: "player code", tone: "plain" },
    { id: "backend", x: 60, y: 210, w: 200, h: 70, title: "Site backend", sub: "the proxy", tone: "plain" },
    { id: "server", x: 60, y: 350, w: 200, h: 70, title: "License server", sub: "license.example.com", tone: "data", stage: 4 },
  ] as Box[],
  arrows: [
    { n: 1, x1: 124, y1: 78, x2: 176, y2: 78, stage: 1 },
    { n: 2, x1: 196, y1: 136, x2: 196, y2: 210, stage: 2 },
    { n: 3, x1: 196, y1: 280, x2: 196, y2: 350, stage: 3 },
    { n: 5, x1: 240, y1: 350, x2: 240, y2: 280, stage: 5 },
    { n: 5, x1: 240, y1: 210, x2: 240, y2: 136, stage: 5 },
    { n: 6, x1: 176, y1: 112, x2: 124, y2: 112, stage: 6 },
  ] as Arrow[],
}

function Layout({ g, stage }: { g: typeof WIDE; stage: number }) {
  const cls = (s?: number) => (s === undefined ? "" : s < stage ? " is-done" : s === stage ? " is-on" : "")
  return (
    <svg viewBox={g.vb} className="lf-svg" role="img" aria-label="Diagram of the license fetch: CDM, page, site backend, license server" focusable="false">
      <rect className="lf-phone" x={g.phone.x} y={g.phone.y} width={g.phone.w} height={g.phone.h} rx={10} />
      <text className="lf-small" x={g.phoneLabel.x} y={g.phoneLabel.y}>Alice&apos;s phone</text>
      {g.boxes.map((b) => (
        <g key={b.id} className={`lf-box lf-box--${b.tone}${b.stage === undefined ? " is-done" : cls(b.stage)}`}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={8} />
          <text className="lf-title" x={b.x + b.w / 2} y={b.y + 38} textAnchor="middle">{b.title}</text>
          <text className="lf-sub" x={b.x + b.w / 2} y={b.y + 60} textAnchor="middle">{b.sub}</text>
          {b.id === "server" && <><circle className="lf-badge" cx={b.x + 16} cy={b.y + 16} r={9} /><text className="lf-badge-n" x={b.x + 16} y={b.y + 20} textAnchor="middle">4</text></>}
        </g>
      ))}
      {g.arrows.map((a, i) => {
        const dx = Math.sign(a.x2 - a.x1), dy = Math.sign(a.y2 - a.y1)
        const hx = a.x2 - dx * 8, hy = a.y2 - dy * 8
        const mx = Math.round((a.x1 + a.x2) / 2), my = Math.round((a.y1 + a.y2) / 2)
        return (
          <g key={i} className={`lf-arrow${cls(a.stage)}`}>
            <line className="lf-line" x1={a.x1} y1={a.y1} x2={hx} y2={hy} />
            <path className="lf-head" d={dx !== 0 ? `M${a.x2} ${a.y2} L${hx} ${a.y2 - 5} L${hx} ${a.y2 + 5} Z` : `M${a.x2} ${a.y2} L${a.x2 - 5} ${hy} L${a.x2 + 5} ${hy} Z`} />
            <circle className="lf-badge" cx={dx !== 0 ? mx : a.x1 + 14} cy={dx !== 0 ? my - 14 : my} r={9} />
            <text className="lf-badge-n" x={dx !== 0 ? mx : a.x1 + 14} y={dx !== 0 ? my - 10 : my + 4} textAnchor="middle">{a.n}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function FlowFigure({ stage }: { stage: number }) {
  return (
    <div className="lf-flow">
      <div className="lf-wide"><Layout g={WIDE} stage={stage} /></div>
      <div className="lf-tall"><Layout g={TALL} stage={stage} /></div>
      <p className="u-cap lf-flow-note">Numbers on the arrows are the steps. Hops 1 to 3 carry the request ({data.request.length / 2} bytes), hops 5 and 6 the response ({data.response.length / 2} bytes). The license server never talks to the phone directly.</p>
    </div>
  )
}
