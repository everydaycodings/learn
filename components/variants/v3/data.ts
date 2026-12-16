import { entries, subjects, type Entry } from "@/lib/catalog"
import { AtomIcon, CpuIcon, FilmStripIcon, GlobeIcon, LockKeyIcon, MathOperationsIcon } from "@phosphor-icons/react"

const ICONS: Record<string, typeof AtomIcon> = { LockKey: LockKeyIcon, FilmStrip: FilmStripIcon, Globe: GlobeIcon, Cpu: CpuIcon, MathOperations: MathOperationsIcon, Atom: AtomIcon }
export const iconFor = (name: string) => ICONS[name] ?? AtomIcon

/** One hue per family, by subject index. */
const HUES = [65, 22, 235, 295, 150, 350]
export const hueOf = (slug: string) => HUES[Math.max(0, subjects.findIndex((s) => s.slug === slug)) % HUES.length]

const STOP = new Set("how the a an in of by and to with is inside on for at vs from your why what".split(" "))
const used = new Set(subjects.map((s) => s.symbol))
const symbols = new Map<string, string>()
for (const e of entries) {
  if (e.kind === "subject") { symbols.set(e.id, e.subject.symbol); continue }
  const words = e.title.split(/[^A-Za-z0-9]+/).filter(Boolean)
  const sig = words.filter((w) => !STOP.has(w.toLowerCase()))
  const first = (sig[0] ?? words[0])[0].toUpperCase()
  const pool = [...(sig.length ? sig : words).join("").slice(1).toLowerCase()]
  const c = pool.find((ch) => /[a-z]/.test(ch) && !used.has(first + ch))
  const sym = first + (c ?? String(symbols.size % 10))
  used.add(sym)
  symbols.set(e.id, sym)
}
export const symbolOf = (id: string) => symbols.get(id) ?? "?"
export const numberOf = (id: string) => entries.findIndex((e) => e.id === id) + 1

export const kids = (e: Entry) => {
  const d = e.id.split("/").length + 1
  return entries.filter((x) => x.id.startsWith(e.id + "/") && x.id.split("/").length === d)
}
const lessonCount = (e: Entry) => entries.filter((x) => x.kind === "lesson" && x.id.startsWith(e.id + "/")).length
export const datum = (e: Entry) => (e.lesson ? `${e.lesson.minutes}m` : `${lessonCount(e)}L`)
export const datumLabel = (e: Entry) => (e.lesson ? `${e.lesson.minutes} minutes` : `${lessonCount(e)} lessons`)
