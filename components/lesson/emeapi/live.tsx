"use client"
// A real EME playback in the reader's own browser with Clear Key, logged call by call. If the browser cannot do it, the page says so
// and the recorded trace below it is what a Chromium run printed. The "license server" is the same makeLicense the lesson checks.
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { makeLicense, ERROR_TEXT, KEYS, type ServerError } from "@/lib/emeapi"
import { CLIP_B64 } from "./clip/clip-data"
import { CONFIGS, MIME, RECORDED, RECORDED_NOTE, type Line } from "./data"
import "./ea.css"

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("")
const short = (s: string, n = 28) => (s.length > n ? s.slice(0, n) + "..." : s)
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function play(video: HTMLVideoElement, refuse: boolean, add: (l: Line) => void, alive: () => boolean) {
  const call = async <T,>(text: string, f: () => Promise<T>, show: (v: T) => string): Promise<T> => {
    const v = await f()
    if (alive()) add({ call: text, result: show(v) })
    return v
  }
  const access = await call('navigator.requestMediaKeySystemAccess("org.w3.clearkey", configs)', () => navigator.requestMediaKeySystemAccess("org.w3.clearkey", CONFIGS), (a) => {
    const c = a.getConfiguration()
    return `access.keySystem = ${a.keySystem}; granted initDataTypes: ${(c.initDataTypes ?? []).join(", ")}; persistentState: ${c.persistentState}; sessionTypes: ${(c.sessionTypes ?? []).join(", ")}`
  })
  const keys = await call("access.createMediaKeys()", () => access.createMediaKeys(), () => "a MediaKeys object")
  await call("video.setMediaKeys(mediaKeys)", () => video.setMediaKeys(keys), () => "resolved")

  const ms = new MediaSource()
  video.src = URL.createObjectURL(ms)
  await new Promise((r) => ms.addEventListener("sourceopen", r, { once: true }))
  const sb = ms.addSourceBuffer(MIME)
  add({ call: `mediaSource.addSourceBuffer('${MIME}')`, result: "a SourceBuffer, the page can now append segments" })

  video.addEventListener("waitingforkey", () => alive() && add({ call: "event: waitingforkey", result: "playback is blocked until a key arrives" }))
  video.addEventListener("ended", () => alive() && add({ call: "event: ended", result: "the clip played to its end" }))
  video.addEventListener("encrypted", async (e) => {
    if (!alive()) return
    const ev = e as MediaEncryptedEvent
    const data = ev.initData ? ev.initData : new ArrayBuffer(0)
    add({ call: "event: encrypted", result: `initDataType = "${ev.initDataType}", initData = ${data.byteLength} bytes, starting ${short(hex(data), 24)}` })
    const session = keys.createSession("temporary")
    add({ call: 'mediaKeys.createSession("temporary")', result: "a MediaKeySession" })
    session.addEventListener("message", async (m) => {
      const msg = m as MediaKeyMessageEvent
      const text = new TextDecoder().decode(msg.message)
      add({ call: "event: message", result: `messageType = "${msg.messageType}", message = ${text}` })
      await wait(150)
      const r = makeLicense(text, refuse ? {} : KEYS)
      if (!r.ok) {
        add({ call: "license server answers", result: `refused: ${r.error} (${ERROR_TEXT[r.error as ServerError]}). The page does not call update().`, bad: true })
        return
      }
      add({ call: "license server answers", result: r.body })
      await call("session.update(license)", () => session.update(new TextEncoder().encode(r.body)), () => "resolved")
    })
    session.addEventListener("keystatuseschange", () => {
      const list = Array.from(session.keyStatuses, ([k, s]) => `${short(hex(k as ArrayBuffer), 12)} is ${s}`)
      if (alive()) add({ call: "event: keystatuseschange", result: `session.keyStatuses: ${list.join("; ") || "(empty)"}` })
    })
    await call("session.generateRequest(initDataType, initData)", () => session.generateRequest(ev.initDataType, data), () => `resolved; session.sessionId = "${session.sessionId}"`)
  }, { once: true })

  const clip = Uint8Array.from(atob(CLIP_B64), (c) => c.charCodeAt(0))
  sb.addEventListener("updateend", () => { if (ms.readyState === "open") ms.endOfStream() }, { once: true })
  sb.appendBuffer(clip)
  add({ call: "sourceBuffer.appendBuffer(segmentBytes)", result: `${clip.length} bytes of locked video handed to the browser` })
  await video.play().catch(() => undefined)
}

function Log({ lines, label }: { lines: Line[]; label: string }) {
  return (
    <ol className="ea-log" aria-label={label}>
      {lines.map((l, i) => (
        <li key={i} className={l.bad ? "is-bad" : undefined}><code>{l.call}</code><span>{l.result}</span></li>
      ))}
    </ol>
  )
}

const subscribe = () => () => {}
const getSupport = (): "yes" | "no" =>
  typeof MediaSource !== "undefined" && typeof navigator.requestMediaKeySystemAccess === "function" && MediaSource.isTypeSupported(MIME) ? "yes" : "no"

export function LiveDemo() {
  const support = useSyncExternalStore(subscribe, getSupport, () => "unknown")
  const [refuse, setRefuse] = useState(false)
  const [run, setRun] = useState(0)
  const [lines, setLines] = useState<Line[]>([])
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (run === 0 || !video.current) return
    let on = true
    play(video.current, refuse, (l) => on && setLines((x) => [...x, l]), () => on).catch((e: unknown) =>
      on && setLines((x) => [...x, { call: "error", result: `${(e as Error).name}: ${(e as Error).message}`, bad: true }]))
    return () => { on = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run])

  return (
    <section className="u-panel ea-demo" aria-labelledby="ea-live-h">
      <p className="ea-h" id="ea-live-h">Play a locked clip with Clear Key, in this browser</p>
      <p className="u-cap">The clip is 2 seconds of a made-up test pattern, encrypted with the course key. Every line below is printed by your browser as the call really returns.</p>
      {support === "no" && <p className="u-err" role="status">This browser cannot run the demo here (it needs a secure page, Media Source Extensions, and VP9 in MP4). The recorded trace below shows what one run printed.</p>}
      <div className="ea-ctl">
        <label className="u-toggle"><input type="checkbox" checked={refuse} onChange={(e) => setRefuse(e.target.checked)} /> Make the license server refuse (it does not know the key)</label>
        <button type="button" className="u-btn" disabled={support !== "yes"} onClick={() => { setLines([]); setRun((n) => n + 1) }}>{run === 0 ? "Run the playback" : "Run it again"}</button>
      </div>
      <div className="ea-grid2">
        <div>
          <video key={run} ref={video} className="ea-video" muted playsInline controls aria-label="The demo clip" />
        </div>
        <div aria-live="polite">
          {lines.length > 0 ? <Log lines={lines} label="Calls and events from your browser" /> : <p className="u-cap">Nothing has run yet.</p>}
        </div>
      </div>
      <details open={support === "no"}>
        <summary>A recorded trace (not live)</summary>
        <p className="u-cap">{RECORDED_NOTE}</p>
        <Log lines={RECORDED} label="Recorded calls and events" />
      </details>
    </section>
  )
}
