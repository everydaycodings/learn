import { entries } from "@/lib/catalog"
import { EntryLink } from "./entry-link"

// One 8-second loop: plaintext -> encrypted -> travels locked -> licence server sends key -> player shows it.
// Moving dots are SMIL (hidden under reduced motion); stage reveals are CSS keyframes. Default state is the finished picture.
const A = "M244 79 H312"
const B = "M426 134 V198 H134 V258"
const C = "M316 329 H248"
const LOOP = { dur: "8s", repeatCount: "indefinite", calcMode: "linear" } as const

const lesson = entries.find((e) => e.id === "computer-science/drm/license-flow/widevine-license")!

export function CutawayFigure() {
  return (
    <figure className="s-figure">
      <svg viewBox="0 0 560 420" role="img" aria-labelledby="s-fig-title s-fig-desc">
        <title id="s-fig-title">How a streamed video stays locked until it reaches your player</title>
        <desc id="s-fig-desc">
          The word Hello is encrypted into unreadable bytes, travels locked to the player, and a licence server hands the
          player the key, so the player can show Hello again.
        </desc>
        <defs>
          <marker id="s-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M0 0 L8 4 L0 8 z" className="fg-arrow" />
          </marker>
        </defs>

        {/* wires */}
        <path d={A} className="fg-wire" markerEnd="url(#s-arrow)" />
        <text x="278" y="68" textAnchor="middle" className="fg-wire-label">encrypt</text>
        <path d={B} className="fg-wire" markerEnd="url(#s-arrow)" />
        <text x="280" y="190" textAnchor="middle" className="fg-wire-label">travels locked</text>
        <path d={C} className="fg-wire key" markerEnd="url(#s-arrow)" />
        <text x="282" y="319" textAnchor="middle" className="fg-wire-label key">key</text>

        {/* 1 plaintext */}
        <rect x="24" y="24" width="220" height="110" rx="12" className="fg-panel" />
        <text x="44" y="52" className="fg-label">Plaintext</text>
        <text x="44" y="106" className="fg-big">Hello</text>

        {/* 2 encrypted */}
        <rect x="316" y="24" width="220" height="110" rx="12" className="fg-panel fg-hl-cipher" />
        <text x="336" y="52" className="fg-label">Encrypted</text>
        <g transform="translate(504 38)" aria-hidden>
          <rect x="0" y="7" width="14" height="11" rx="2" className="fg-red" />
          <path d="M3 7 V5 a4 4 0 0 1 8 0 V7" className="fg-red-stroke" />
        </g>
        <text x="336" y="102" className="fg-bytes fg-bytes-in">3f 9a c1 07 5e</text>

        {/* 3 licence server */}
        <rect x="316" y="262" width="220" height="134" rx="12" className="fg-panel" />
        <text x="336" y="290" className="fg-label">Licence server</text>
        <g transform="translate(336 316)" aria-hidden>
          <circle cx="9" cy="9" r="7" className="fg-amber-stroke" />
          <path d="M16 9 H36 M30 9 V15 M25 9 V13" className="fg-amber-stroke" />
        </g>
        <text x="336" y="360" className="fg-note">Checks the player first,</text>
        <text x="336" y="378" className="fg-note">then hands over the key.</text>

        {/* 4 player */}
        <rect x="24" y="262" width="220" height="134" rx="12" className="fg-panel fg-hl-player" />
        <text x="44" y="290" className="fg-label">Your player</text>
        <rect x="44" y="302" width="180" height="76" rx="8" className="fg-screen" />
        <text x="134" y="347" textAnchor="middle" className="fg-bytes fg-locked">3f 9a c1 07 5e</text>
        <text x="134" y="352" textAnchor="middle" className="fg-big fg-clear">Hello</text>

        {/* moving parts */}
        <g className="mv" aria-hidden>
          <circle r="6" className="fg-blue" opacity="0">
            <animateMotion path={A} {...LOOP} keyPoints="0;0;1;1" keyTimes="0;0.04;0.18;1" />
            <animate attributeName="opacity" {...LOOP} values="0;1;1;0;0" keyTimes="0;0.04;0.17;0.19;1" />
          </circle>
          <circle r="6" className="fg-red" opacity="0">
            <animateMotion path={B} {...LOOP} keyPoints="0;0;1;1" keyTimes="0;0.26;0.5;1" />
            <animate attributeName="opacity" {...LOOP} values="0;0;1;1;0;0" keyTimes="0;0.25;0.27;0.49;0.51;1" />
          </circle>
          <circle r="6" className="fg-amber" opacity="0">
            <animateMotion path={C} {...LOOP} keyPoints="0;0;1;1" keyTimes="0;0.56;0.7;1" />
            <animate attributeName="opacity" {...LOOP} values="0;0;1;1;0;0" keyTimes="0;0.55;0.57;0.69;0.71;1" />
          </circle>
        </g>
      </svg>
      <figcaption>
        Every video you stream makes this trip. The bytes stay locked the whole way, and only a player that the licence
        server trusts ever gets the key. <EntryLink entry={lesson}>Follow the whole trip in the Widevine lesson.</EntryLink>
      </figcaption>
    </figure>
  )
}
