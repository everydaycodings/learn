// Checks the shape of every lesson: levels, review questions, and the ids used in its MDX.
// Run: node lib/__checks__/lessons.check.ts
import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { PRIMERS } from "../../components/lesson/primers/ids.ts"
import type { LessonMeta } from "../lesson-types.ts"

const problems: string[] = []
const primers = readdirSync("content/primers").filter((f) => f.endsWith(".mdx")).map((f) => path.basename(f, ".mdx"))
if (Object.keys(PRIMERS).sort().join() !== primers.sort().join()) problems.push(`primers registered (${Object.keys(PRIMERS)}) and written (${primers}) differ`)
const metas = (readdirSync("content/lessons", { recursive: true }) as string[]).filter((f) => path.basename(f) === "meta.ts").map((f) => path.join("content/lessons", f))
if (!metas.length) problems.push("no lessons found (run from the repo root)")

/** Values of `attr` on every <Tag> in the MDX. */
const ids = (mdx: string, tag: string, attr = "id") => [...mdx.matchAll(new RegExp(`<${tag}\\s[^>]*?${attr}="([^"]+)"`, "g"))].map((m) => m[1])

for (const file of metas) {
  const dir = path.dirname(file)
  const { meta } = (await import(path.resolve(file))) as { meta: LessonMeta }
  const mdx = readFileSync(path.join(dir, "lesson.mdx"), "utf8")
  const bad = (msg: string) => problems.push(`${dir.replace("content/lessons/", "")}: ${msg}`)

  for (const id of ids(mdx, "Term")) if (!(id in meta.glossary)) bad(`<Term id="${id}"> is not in the glossary`)
  for (const id of ids(mdx, "Primer")) if (!primers.includes(id)) bad(`<Primer id="${id}"> has no content/primers/${id}.mdx`)

  const exercises = meta.exercises ?? []
  const used = [...mdx.matchAll(/props\.exercises(?:\["([^"]+)"\]|\.(\w+))/g)].map((m) => m[1] ?? m[2])
  if (used.join() !== exercises.join()) bad(`exercises in meta (${exercises}) and in the MDX (${used}) differ`)
  for (const e of exercises) if (!existsSync(path.join(dir, "exercises", e, "tests.json"))) bad(`exercise ${e} has no tests.json`)

  const levels = meta.levels ?? []
  const placed = ids(mdx, "Level")
  if (placed.join() !== levels.map((l) => l.id).join()) bad(`levels in meta (${levels.map((l) => l.id)}) and in the MDX (${placed}) differ`)
  for (const l of levels) {
    if (!l.title || !l.promise || !(l.minutes > 0)) bad(`level ${l.id} needs a title, a promise and minutes`)
    if (!l.learned.length) bad(`level ${l.id} has no "learned" lines for its stopping point`)
    if (!l.review.length) bad(`level ${l.id} has no review questions`)
    if (new Set(l.review.map((q) => q.id)).size !== l.review.length) bad(`level ${l.id} repeats a review question id`)
    for (const q of l.review) {
      if (!(q.answer in q.options)) bad(`review question ${q.id}: answer ${q.answer} is not an option`)
      if (!q.why) bad(`review question ${q.id} does not explain its answer`)
    }
  }
}

if (problems.length) {
  console.log(problems.map((p) => `FAIL  ${p}`).join("\n"))
  process.exit(1)
}
console.log(`lessons ok (${metas.length})`)
