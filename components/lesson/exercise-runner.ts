// One worker per language, made on its first Run and shared by every exercise, so Python downloads once.
// A run that takes too long ends that worker (an endless loop cannot be interrupted any other way); the next Run makes a new one.
import { PY_HELPER, lead, pushOut, type RunResult } from "./exercise-core"
import type { FromWorker, Job } from "./exercise-worker"
import type { RunLang } from "@/lib/lesson-types"

export type Reply = { result: RunResult; fail?: "load" | "timeout" | "stopped" }
type Pending = { lang: RunLang; resolve(r: Reply): void; onPhase(p: "download" | "run"): void; timer?: ReturnType<typeof setTimeout> }

const LIMIT = 3000 // ms of running; the Python download does not count
const empty: RunResult = { outcomes: [], out: [] }
const pending = new Map<number, Pending>()
const workers: Partial<Record<RunLang, Worker>> = {}
let nextId = 0
let mounted = 0

/** End a language's worker. `culprit` gets `fail`; anything else that was running there is reported as stopped. */
function end(lang: RunLang, culprit?: number, fail: Reply["fail"] = "stopped") {
  workers[lang]?.terminate()
  delete workers[lang]
  for (const [id, p] of pending) {
    if (p.lang !== lang) continue
    clearTimeout(p.timer)
    pending.delete(id)
    p.resolve({ result: empty, fail: culprit === undefined || id === culprit ? fail : "stopped" })
  }
}

function start(lang: RunLang) {
  const w = lang === "python" ? new Worker("/exercise-python.js", { type: "module" }) : new Worker(new URL("./exercise-worker.ts", import.meta.url), { type: "module" })
  w.onmessage = ({ data: m }: MessageEvent<FromWorker>) => {
    const p = pending.get(m.id)
    if (!p) return
    if (m.type === "phase") {
      p.onPhase(m.phase)
      if (m.phase === "run") p.timer = setTimeout(() => end(lang, m.id, "timeout"), LIMIT)
      return
    }
    clearTimeout(p.timer)
    pending.delete(m.id)
    const out: string[] = []
    m.result.out.forEach((s) => pushOut(out, s))
    p.resolve({ result: { ...m.result, out }, fail: m.fail })
  }
  w.onerror = () => end(lang, undefined, "load")
  return w
}

export function runExercise(job: Omit<Job, "id">, onPhase: Pending["onPhase"]) {
  const id = nextId++
  const { lang } = job
  const done = new Promise<Reply>((resolve) => {
    pending.set(id, { lang, resolve, onPhase })
    try {
      ;(workers[lang] ??= start(lang)).postMessage(lang === "python" ? { ...job, id, prelude: lead(job.prelude), helper: PY_HELPER } : { ...job, id })
    } catch {
      end(lang, id, "load")
    }
  })
  return { done, stop: () => pending.has(id) && end(lang, id, "stopped") }
}

/** Call when an Exercise mounts; the returned function, on unmount, ends the workers once no exercise is left. */
export function retainWorker() {
  mounted++
  return () => {
    if (--mounted === 0) (["ts", "python"] as const).forEach((l) => end(l))
  }
}
