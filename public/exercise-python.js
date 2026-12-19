// Runs a reader's Python with Pyodide, for components/lesson/exercise-runner.ts.
// It lives in public/ because Pyodide needs a real module worker, and Turbopack turns bundled workers into classic ones.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/" // pinned
const MAX_LINES = 41 // one more than the page shows, so it can say there was more

let py
const load = (helper) =>
  (py ??= (async () => {
    const { loadPyodide } = await import(`${PYODIDE}pyodide.mjs`)
    const p = await loadPyodide({ indexURL: PYODIDE })
    p.runPython(helper)
    return p
  })())

self.onmessage = async ({ data: j }) => {
  let p
  try {
    if (!py) postMessage({ id: j.id, type: "phase", phase: "download" })
    p = await load(j.helper)
  } catch {
    py = undefined // let "Try again" start over
    return postMessage({ id: j.id, type: "done", result: { outcomes: [], out: [] }, fail: "load" })
  }
  postMessage({ id: j.id, type: "phase", phase: "run" })
  const printed = []
  const batched = (s) => printed.length < MAX_LINES && printed.push(s)
  p.setStdout({ batched })
  p.setStderr({ batched })
  const result = JSON.parse(p.globals.get("exercise_run")(j.prelude, j.code, j.entry, JSON.stringify(j.tests)))
  postMessage({ id: j.id, type: "done", result: { ...result, out: printed } })
}
