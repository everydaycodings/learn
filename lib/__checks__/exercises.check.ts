// Checks every lesson exercise: files, hints, tests, known mistakes, both solutions pass, both starters fail but load.
// Run: node lib/__checks__/exercises.check.ts   (from the repo root)
// Python needs python3: skipped locally when missing, a failure with CI=true. TypeScript runs through the same sucrase + Function path as the page.
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { transform } from "sucrase"
import { PY_HELPER, judge, lead, runTs, sameJson, type RunResult } from "../../components/lesson/exercise-core.ts"
import type { ExerciseSpec, RunLang } from "../lesson-types.ts"

const CI = process.env.CI === "true"
let failed = false
const fail = (msg: string) => { console.log(`FAIL  ${msg}`); failed = true }
const EXT: Record<RunLang, string> = { ts: "ts", python: "py" }

type Job = { id: string; lang: RunLang; spec: ExerciseSpec; prelude: string; code: string; want: "pass" | "fail" }
const jobs: Job[] = []
const read = (dir: string, f: string) => (existsSync(path.join(dir, f)) ? readFileSync(path.join(dir, f), "utf8") : null)

const dirs = readdirSync("content/lessons", { recursive: true, encoding: "utf8" })
  .filter((f) => /(^|\/)exercises\/[^/]+\/tests\.json$/.test(f))
  .map((f) => path.join("content/lessons", path.dirname(f)))
  .sort()
if (!dirs.length) fail("no exercises found (run from the repo root)")
for (const dir of dirs) {
  const name = dir.split("/").slice(-3).join("/")
  const spec: ExerciseSpec = JSON.parse(readFileSync(path.join(dir, "tests.json"), "utf8"))
  if (spec.hints.length < 3) fail(`${name}: needs 3 or more hints`)
  if (!spec.tests.length) fail(`${name}: needs a test`)
  for (const m of spec.mistakes) {
    if (!spec.tests[m.test]) fail(`${name}: a mistake points at test ${m.test}, which does not exist`)
    else if (sameJson(m.output, spec.tests[m.test].expected)) fail(`${name}: mistake output equals expected for test ${m.test}`)
  }
  for (const lang of ["ts", "python"] as RunLang[]) {
    const [starter, solution] = ["starter", "solution"].map((f) => read(dir, `${f}.${EXT[lang]}`))
    if (starter === null || solution === null) { fail(`${name}: starter.${EXT[lang]} and solution.${EXT[lang]} are both needed`); continue }
    const prelude = read(dir, `prelude.${EXT[lang]}`) ?? ""
    jobs.push({ id: `${name} ${lang} solution`, lang, spec, prelude, code: solution, want: "pass" })
    jobs.push({ id: `${name} ${lang} starter`, lang, spec, prelude, code: starter, want: "fail" })
  }
}

// Python: one process for every job
let py: RunResult[] = []
const pyJobs = jobs.filter((j) => j.lang === "python")
if (pyJobs.length) {
  try {
    const script = `${PY_HELPER}\nimport sys\nfor j in json.load(sys.stdin):\n    print(exercise_run(j["prelude"], j["code"], j["entry"], j["tests"]))\n`
    const stdin = JSON.stringify(pyJobs.map((j) => ({ prelude: lead(j.prelude), code: j.code, entry: j.spec.entry.python, tests: JSON.stringify(j.spec.tests.map((t) => t.args)) })))
    py = execFileSync("python3", ["-I", "-c", script], { input: stdin, encoding: "utf8", timeout: 60_000 }).trim().split("\n").map((l) => JSON.parse(l))
  } catch (e) {
    if ((e as { code?: string }).code === "ENOENT") {
      if (CI) fail("python3 is not installed")
      else console.log("skip  python exercises (python3 not installed)")
    } else fail(`python run failed: ${String((e as { stderr?: string }).stderr || e).slice(0, 500)}`)
    for (const j of pyJobs) jobs.splice(jobs.indexOf(j), 1)
  }
}

let n = 0
for (const j of jobs) {
  const r = j.lang === "ts" ? runTs(transform, j.prelude, j.code, j.spec.entry.ts, j.spec.tests.map((t) => t.args)) : py[n++] ?? { outcomes: [], out: [] }
  if (r.load) { fail(`${j.id}: does not load: ${r.load.name}: ${r.load.message}${r.load.line ? ` (line ${r.load.line})` : ""}`); continue }
  const passes = r.outcomes.map((o, i) => judge(j.spec, i, o).pass)
  if (j.want === "pass" && !passes.every(Boolean)) fail(`${j.id}: fails test ${passes.indexOf(false)} (${j.spec.tests[passes.indexOf(false)].name})`)
  if (j.want === "fail" && passes.every(Boolean)) fail(`${j.id}: already passes, it should fail at least one test`)
}
console.log(failed ? "exercises: FAILED" : `exercises: ${dirs.length} checked`)
process.exit(failed ? 1 : 0)
