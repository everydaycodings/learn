"use client"
// "Write it yourself": the reader edits code in the page and runs it against tests. Wrong is neutral ink, right is blue, never red.
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { CheckCircleIcon, CircleIcon, WarningCircleIcon } from "@phosphor-icons/react"
import { useLang } from "./use-lang"
import { hex, judge, plainError, show } from "./exercise-core"
import { retainWorker, runExercise, type Reply } from "./exercise-runner"
import type { ExerciseData, Json, LangId, RunLang } from "@/lib/lesson-types"
import "./exercise.css"

const NAMES: Record<RunLang, string> = { ts: "TypeScript", python: "Python" }
const OTHER: Partial<Record<LangId, string>> = { c: "C", rust: "Rust", go: "Go" }
const ALL: LangId[] = ["ts", "python", "c", "rust", "go"]

const Value = ({ v }: { v: Json }) => (
  <>
    <code>{show(v)}</code>
    {hex(v) && <span className="ex-hex">hex {hex(v)}</span>}
  </>
)

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb)
  return () => window.removeEventListener("storage", cb)
}
const read = (k: string) => {
  try { return localStorage.getItem(k) } catch { return null } // storage blocked: code just is not remembered
}

function indentOf(text: string, pos: number) {
  const start = text.lastIndexOf("\n", pos - 1) + 1
  const line = text.slice(start, pos)
  return { indent: /^[ \t]*/.exec(line)![0], opens: /[{([:]\s*$/.test(line) }
}

export function Exercise({ data, children }: { data: ExerciseData; children: ReactNode }) {
  const id = useId()
  const path = usePathname()
  const [stored, setLang] = useLang(ALL)
  const lang: RunLang = stored === "python" ? "python" : "ts"
  const [drafts, setDrafts] = useState<Partial<Record<RunLang, string>>>({}) // edits made on this page
  const [undo, setUndo] = useState<string | null>(null) // code before the last Reset
  const [hints, setHints] = useState(0)
  const [solution, setSolution] = useState(false)
  const [phase, setPhase] = useState<"idle" | "download" | "run">("idle")
  const [reply, setReply] = useState<{ lang: RunLang; r: Reply } | null>(null)
  const stop = useRef<(() => void) | null>(null)
  const escaped = useRef(false)
  const area = useRef<HTMLTextAreaElement>(null)
  const key = (l: RunLang) => `learn:code:${path}#${data.name}:${l}` // the page path tells lessons apart

  useEffect(() => {
    const release = retainWorker()
    return () => { release(); stop.current?.() }
  }, [])

  const saved = useSyncExternalStore(subscribe, () => read(key(lang)), () => null) // null on the server, so no hydration mismatch
  const code = drafts[lang] ?? saved ?? data.files[lang].starter
  const edit = (next: string) => {
    setDrafts((d) => ({ ...d, [lang]: next }))
    setUndo(null)
    try { localStorage.setItem(key(lang), next) } catch {}
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget
    const type = (s: string) => document.execCommand("insertText", false, s) || edit(el.value.slice(0, el.selectionStart) + s + el.value.slice(el.selectionEnd)) // execCommand keeps undo working
    if (e.key === "Escape") { escaped.current = true; return }
    if (e.key === "Tab" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (escaped.current) { escaped.current = false; return } // leave the field
      e.preventDefault()
      type(lang === "python" ? "    " : "  ")
      return
    }
    escaped.current = false
    if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && !e.nativeEvent.isComposing) {
      const { indent, opens } = indentOf(el.value, el.selectionStart)
      e.preventDefault()
      type("\n" + indent + (opens ? (lang === "python" ? "    " : "  ") : ""))
    }
  }

  async function run() {
    setReply(null)
    setPhase("run")
    const job = runExercise(
      { lang, prelude: data.files[lang].prelude, code, entry: data.entry[lang], tests: data.tests.map((t) => t.args) },
      setPhase,
    )
    stop.current = job.stop
    const r = await job.done
    stop.current = null
    setPhase("idle")
    setReply({ lang, r })
  }

  const shown = reply?.lang === lang ? reply.r : null // a result belongs to the language it ran in
  const verdicts = shown?.result.outcomes.map((o, i) => judge(data, i, o)) ?? []
  const passed = verdicts.filter((v) => v.pass).length
  const load = shown?.result.load
  const where = (line?: number) => (line ? `Line ${line}: ` : "")
  let status = ""
  if (phase === "download") status = "Downloading Python. This happens once and can take a few seconds."
  else if (phase === "run") status = "Running your code…"
  else if (shown?.fail === "timeout") status = "Your code ran for more than 3 seconds, so it was stopped. A loop that never ends is the usual reason."
  else if (shown?.fail === "stopped") status = "Stopped. Your code is unchanged."
  else if (shown?.fail === "load") status = lang === "python" ? "Python could not be downloaded. Check your connection, then try again, or use TypeScript." : "The code runner could not be loaded. Check your connection, then try again."
  else if (load) status = "Your code has a problem, so no test could run."
  else if (shown) status = passed === data.tests.length ? `All ${passed} tests pass. Well done.` : `${passed} of ${data.tests.length} tests pass. Each one below says what it expected.`

  const pre = data.files[lang].prelude

  return (
    <section className="u-panel ex" aria-label={`Exercise: ${data.title}`}>
      <h3 className="ex-title">{data.title}</h3>
      <div className="ex-prompt">{children}</div>

      <div className="ex-bar">
        <div role="group" aria-label="Language" className="ex-langs">
          {(Object.keys(NAMES) as RunLang[]).map((l) => (
            <button key={l} type="button" className="u-btn-quiet" aria-pressed={lang === l} onClick={() => setLang(l)}>{NAMES[l]}</button>
          ))}
        </div>
        <p className="u-cap">
          {OTHER[stored] ? `Your lessons are showing ${OTHER[stored]}, which does not run here, so this exercise uses TypeScript. ` : ""}
          {lang === "ts" ? "Plain JavaScript works in the TypeScript editor too." : ""}
        </p>
      </div>

      <div className="ex-work">
        {pre && (
          <details className="ex-pre">
            <summary>Code already written for you</summary>
            <pre>{pre}</pre>
          </details>
        )}

        <div className="ex-field">
          <label htmlFor={`${id}-code`}>Your code ({NAMES[lang]})</label>
          <textarea
            ref={area}
            id={`${id}-code`}
            value={code}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={onKey}
            onBlur={() => (escaped.current = false)}
            aria-describedby={`${id}-tab`}
            rows={Math.min(Math.max(code.split("\n").length + 1, 6), 24)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            wrap="off"
          />
          <p id={`${id}-tab`} className="u-cap">Tab indents. To move on to the next control, press Escape, then Tab.</p>
        </div>

        <div className="ex-actions">
          {phase === "idle" ? (
            <button type="button" className="u-btn" onClick={run}>Run</button>
          ) : (
            <button type="button" className="u-btn-quiet" onClick={() => stop.current?.()}>Stop</button>
          )}
          {shown?.fail === "load" && (
            <>
              <button type="button" className="u-btn-quiet" onClick={run}>Try again</button>
              {lang === "python" && <button type="button" className="u-btn-quiet" onClick={() => setLang("ts")}>Use TypeScript</button>}
            </>
          )}
          {hints < data.hints.length && <button type="button" className="u-link" onClick={() => setHints(hints + 1)}>Show a hint ({hints + 1} of {data.hints.length})</button>}
          <button type="button" className="u-link" aria-expanded={solution} onClick={() => setSolution(!solution)}>{solution ? "Hide solution" : "Show solution"}</button>
          <button type="button" className="u-link" disabled={code === data.files[lang].starter} onClick={() => { setUndo(code); setDrafts((d) => ({ ...d, [lang]: data.files[lang].starter })); try { localStorage.removeItem(key(lang)) } catch {} }}>Reset code</button>
          {undo !== null && <button type="button" className="u-link" onClick={() => edit(undo)}>Undo reset</button>}
        </div>

        {hints > 0 && (
          <ol className="ex-hints" aria-label="Hints">
            {data.hints.slice(0, hints).map((h, i) => <li key={i}>{h}</li>)}
          </ol>
        )}
        {solution && (
          <div className="ex-out">
            <p className="u-cap">One solution ({NAMES[lang]})</p>
            <pre>{data.files[lang].solution}</pre>
          </div>
        )}
      </div>

      <div className="ex-results">
        <div role="status" className="ex-status u-verdict">{status}</div>
        {!status && <p className="ex-empty u-cap">Results appear here when you press Run.</p>}

        {load && (
          <p className="u-err">
            <WarningCircleIcon size={18} aria-hidden />
            <span>{where(load.line)}{plainError(load.name, load.message)}</span>
          </p>
        )}
        {shown && shown.result.out.length > 0 && (
          <div className="ex-out">
            <p className="u-cap">Printed by your code</p>
            <pre>{shown.result.out.join("\n")}</pre>
          </div>
        )}
        {shown && !load && shown.result.outcomes.length > 0 && (
          <ol className="ex-tests">
            {shown.result.outcomes.map((o, i) => {
              const t = data.tests[i]
              const ok = verdicts[i].pass
              return (
                <li key={i} className={ok ? "is-right" : "is-wrong"}>
                  <p className="ex-name">
                    {ok ? <CheckCircleIcon size={18} weight="fill" aria-hidden /> : <CircleIcon size={18} aria-hidden />}
                    <b>{t.name}</b> <span>{ok ? "Passed" : "Not yet"}</span>
                  </p>
                  <dl>
                    <dt>Input</dt>
                    <dd>{t.args.map((a, j) => <div key={j}><Value v={a} /></div>)}</dd>
                    <dt>Returned</dt>
                    <dd>
                      {o.kind === "value" && <Value v={o.value} />}
                      {o.kind === "nothing" && <><code>{o.text}</code><span className="ex-hex">not a plain value. Does the function return its result?</span></>}
                      {o.kind === "error" && <span>{where(o.line)}{plainError(o.name, o.message)}</span>}
                    </dd>
                    {!ok && <><dt>Expected</dt><dd><Value v={t.expected} /></dd></>}
                  </dl>
                  {verdicts[i].why && <p className="u-why">{verdicts[i].why}</p>}
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </section>
  )
}
