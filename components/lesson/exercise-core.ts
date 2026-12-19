// The pure part of "exercises that run in the page", shared by the browser worker and lib/__checks__/exercises.check.ts.
// No React, no "@/" imports: Node runs this file directly.
import type { ExerciseSpec, Json } from "../../lib/lesson-types.ts"

export type Outcome =
  | { kind: "value"; value: Json }
  | { kind: "nothing"; text: string } // came back, but not as a plain value the tests can compare (undefined, a function...)
  | { kind: "error"; name: string; message: string; line?: number } // line counts the reader's code only
export type RunResult = { outcomes: Outcome[]; out: string[]; load?: Extract<Outcome, { kind: "error" }> }

/** Key order and number format do not matter; everything else does. */
const canon = (v: Json): string =>
  Array.isArray(v) ? `[${v.map(canon)}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`)}}` : JSON.stringify(v)
export const sameJson = (a: Json, b: Json) => canon(a) === canon(b)

/** Did test `i` pass, and if not, does the output equal a known mistake? */
export function judge(spec: ExerciseSpec, i: number, o: Outcome): { pass: boolean; why?: string } {
  if (o.kind !== "value") return { pass: false }
  if (sameJson(o.value, spec.tests[i].expected)) return { pass: true }
  return { pass: false, why: spec.mistakes.find((m) => m.test === i && sameJson(m.output, o.value))?.why }
}

/** Compact JSON with spaces after commas. */
export const show = (v: Json): string =>
  Array.isArray(v) ? `[${v.map(show).join(", ")}]` : v && typeof v === "object" ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${show(x)}`).join(", ")}}` : JSON.stringify(v)

/** Hex for a list of integers 0-255 (or a list of such lists), else null. */
export const hex = (v: Json): string | null => {
  if (!Array.isArray(v) || v.length < 2) return null
  if (v.every((x) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 255)) return (v as number[]).map((x) => x.toString(16).padStart(2, "0")).join(" ")
  const rows = v.map(hex)
  return rows.every((r) => r !== null) ? rows.join(" | ") : null
}

/** An error in plain words. */
export function plainError(name: string, message: string): string {
  if (/^(SyntaxError|IndentationError|TabError)$/.test(name)) return `The code is not written in a way the computer can read (${message}). Check brackets, colons and indentation near that line.`
  if (/^(ReferenceError|NameError|UnboundLocalError)$/.test(name)) return `A name is used that does not exist yet (${message}). Check the spelling, and that it is defined above where it is used.`
  if (/^(RangeError|IndexError)$/.test(name)) return `Something reached past the end of a list, or a number was out of range (${message}).`
  if (name === "TypeError") return `A value is the wrong kind for what the code does with it (${message}).`
  if (name === "RecursionError") return "A function kept calling itself and never stopped."
  return `${name}: ${message}`
}

const MAX_LINES = 40
/** Collect printed output, capped so an endless print loop cannot fill memory. */
export function pushOut(out: string[], s: string) {
  if (out.length < MAX_LINES) out.push(s.slice(0, 300))
  else if (out.length === MAX_LINES) out.push("(more output not shown)")
}

/** Source text put before the reader's code, ending in a newline, so its lines can be subtracted from error positions. */
export const lead = (prelude: string) => (prelude ? prelude.replace(/\n*$/, "\n") : "")
const count = (s: string) => s.split("\n").length - 1

type Transform = (code: string, opts: { transforms: ["typescript"] }) => { code: string }

const normalise = (v: unknown): Outcome => {
  try {
    if (ArrayBuffer.isView(v)) v = Array.from(v as unknown as ArrayLike<number>)
    const s = JSON.stringify(v)
    if (s !== undefined) return { kind: "value", value: JSON.parse(s) }
  } catch {}
  return { kind: "nothing", text: String(v) }
}

const jsError = (e: unknown, off: number): Extract<Outcome, { kind: "error" }> => {
  const err = e instanceof Error ? e : new Error(String(e))
  // sucrase says "(line:col)"; running code says "<anonymous>:line:col", two lines below the function header
  const parsed = /\((\d+):\d+\)$/.exec(err.message)
  const raw = parsed ? Number(parsed[1]) : Number(/<anonymous>:(\d+):\d+/.exec(err.stack ?? "")?.[1] ?? NaN) - 2
  const line = raw - off
  return { kind: "error", name: err.name, message: err.message.replace(/ \(\d+:\d+\)$/, ""), line: line >= 1 ? line : undefined }
}

/** Run TypeScript (or plain JavaScript): a fresh function scope per call, so nothing leaks between runs. */
export function runTs(transform: Transform, prelude: string, code: string, entry: string, tests: Json[][]): RunResult {
  const pre = lead(prelude), off = count(pre), out: string[] = []
  const fmt = (x: unknown) => { const o = normalise(x); return typeof x === "string" ? x : o.kind === "value" ? show(o.value) : String(x) }
  const log = (...a: unknown[]) => pushOut(out, a.map(fmt).join(" "))
  let fn: ((...a: Json[]) => unknown) | undefined
  try {
    const js = transform(pre + code, { transforms: ["typescript"] }).code
    fn = new Function("console", `${js}\n;return typeof ${entry} === "function" ? ${entry} : undefined`)({ log, info: log, warn: log, error: log })
  } catch (e) {
    return { outcomes: [], out, load: jsError(e, off) }
  }
  const outcomes = tests.map((args): Outcome => {
    if (!fn) return { kind: "error", name: "ReferenceError", message: `${entry} is not defined` }
    try {
      return normalise(fn(...(JSON.parse(JSON.stringify(args)) as Json[]))) // a copy per test: the code may change its arguments
    } catch (e) {
      return jsError(e, off)
    }
  })
  return { outcomes, out }
}

/** Python side of the same job. Runs in Pyodide in the browser and under python3 in the check. Returns JSON. */
export const PY_HELPER = `
import json, traceback

def _plain(v):
    if isinstance(v, (bytes, bytearray, tuple, list)):
        return [_plain(x) for x in v]
    if isinstance(v, dict):
        return {str(k): _plain(x) for k, x in v.items()}
    return v

def _err(e, off):
    if isinstance(e, SyntaxError):
        line, msg = e.lineno, e.msg
    else:
        fr = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == "exercise.py"]
        line, msg = (fr[-1].lineno if fr else None), str(e)
    if line is not None:
        line -= off
        if line < 1:
            line = None
    return {"kind": "error", "name": type(e).__name__, "message": msg, "line": line}

def exercise_run(prelude, code, entry, tests_json):
    off = prelude.count("\\n")
    ns = {"__name__": "exercise"}
    try:
        exec(compile(prelude + code, "exercise.py", "exec"), ns)
    except Exception as e:
        return json.dumps({"load": _err(e, off), "outcomes": []})
    fn = ns.get(entry)
    outs = []
    for args in json.loads(tests_json):
        try:
            if not callable(fn):
                raise NameError(entry + " is not defined")
            v = _plain(fn(*args))
            try:
                json.dumps(v, allow_nan=False)
                outs.append({"kind": "value", "value": v})
            except (TypeError, ValueError):
                outs.append({"kind": "nothing", "text": repr(v)[:200]})
        except Exception as e:
            outs.append(_err(e, off))
    return json.dumps({"load": None, "outcomes": outs})
`
