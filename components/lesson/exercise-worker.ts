// Runs the reader's TypeScript off the main thread, so an endless loop can only freeze this worker (exercise-runner.ts ends it).
// Python has its own worker: public/exercise-python.js.
import { runTs, type RunResult } from "./exercise-core"
import type { Json, RunLang } from "../../lib/lesson-types"

export type Job = { id: number; lang: RunLang; prelude: string; code: string; entry: string; tests: Json[][] }
export type FromWorker = { id: number; type: "phase"; phase: "download" | "run" } | { id: number; type: "done"; result: RunResult; fail?: "load" }

const post = (m: FromWorker) => (self as unknown as { postMessage(m: FromWorker): void }).postMessage(m)

self.onmessage = async ({ data: j }: MessageEvent<Job>) => {
  try {
    const { transform } = await import("sucrase")
    post({ id: j.id, type: "phase", phase: "run" })
    post({ id: j.id, type: "done", result: runTs(transform, j.prelude, j.code, j.entry, j.tests) })
  } catch {
    post({ id: j.id, type: "done", result: { outcomes: [], out: [] }, fail: "load" })
  }
}
