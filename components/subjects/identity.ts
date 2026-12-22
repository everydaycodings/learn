import { subjects } from "@/lib/catalog"

/** Accent per subject or topic slug: [light, dark]. Each passes WCAG AA as text on the light card (#fff) and dark card (#151a22). */
const ACCENTS: Record<string, readonly [string, string]> = {
  "computer-science": ["#2f5bd3", "#8fb0ff"],
  cryptography: ["#1d4fd8", "#86abff"],
  authentication: ["#0e7490", "#56c7dc"],
  drm: ["#7a3fd1", "#c4a1ff"],
  networking: ["#0f766e", "#5ad1bf"],
  systems: ["#b45309", "#f5a35c"],
  maths: ["#be185d", "#f38fbd"],
  science: ["#3f7d1a", "#9fd67a"],
}
// New subjects without a hand-picked accent cycle through the same set.
const FALLBACK = Object.values(ACCENTS)

/** Inline CSS variables that give an element (and its children) the subject's accent in both themes. */
export function subjectStyle(slug: string): React.CSSProperties {
  const [light, dark] = ACCENTS[slug] ?? FALLBACK[Math.max(0, subjects.findIndex((s) => s.slug === slug)) % FALLBACK.length]
  return { "--subj-light": light, "--subj-dark": dark } as React.CSSProperties
}

/** For a topic: its own accent if it has one, otherwise nothing, so it inherits its subject's accent. */
export const topicStyle = (slug: string): React.CSSProperties => (slug in ACCENTS ? subjectStyle(slug) : {})
