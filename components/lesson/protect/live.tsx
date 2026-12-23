"use client"
// A real playback of this lesson's own output in the reader's browser: the pipeline runs here (package -> encrypt -> manifest),
// "cdn.example.com" is a table in memory, the license server is lib/protect.ts's serveLicense, and the browser's Clear Key does the rest.
// Without Media Source Extensions or Clear Key it shows what the same steps compute (lib/protect.ts playSim) and says so.
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import * as P from "@/lib/protect"
import { parseMpd } from "@/lib/manifest"
import "./protect.css"

type Line = { call: string; result: string; bad?: boolean }
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("")
const short = (s: string, n = 28) => (s.length > n ? s.slice(0, n) + "..." : s)
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Ticket = "good" | "expired" | "other-film"
const TICKETS: { id: Ticket; label: string }[] = [
  { id: "good", label: "A good ticket for Lighthouse" },
  { id: "expired", label: "A ticket from six minutes ago" },
  { id: "other-film", label: "A ticket for another film" },
]
const makeTicket = (t: Ticket) => (t === "good" ? P.ticket("alice", P.KID, "alice-phone", P.NOW) : t === "expired" ? P.ticket("alice", P.KID, "alice-phone", P.NOW - 360) : P.ticket("alice", "c3a1f07e92b64d58a0e7314b9d26c8f5", "alice-phone", P.NOW))

async function play(video: HTMLVideoElement, scheme: P.Scheme, ticket: Ticket, add: (l: Line) => void, alive: () => boolean) {
  const log = (call: string, result: string, bad = false) => { if (alive()) add({ call, result, bad }) }
  const packaged = P.protect(P.CLEAR, scheme)
  const files = P.publish(packaged, scheme)
  log("package and encrypt (this page, now)", `${P.CLEAR.init.length + P.CLEAR.segments.reduce((a, s) => a + s.length, 0)} clear bytes became ${packaged.init.length + packaged.segments.reduce((a, s) => a + s.length, 0)} locked bytes in '${scheme}'`)
  const get = (url: string) => { const f = files[url]; log(`GET ${url.replace(P.CDN, "cdn.example.com/lighthouse-test/")}`, typeof f === "string" ? `${f.length} characters` : `${f.length} bytes`); return f }
  const mpd = parseMpd(get(P.MPD_URL) as string, P.MPD_URL)
  const rep = mpd.sets[0].reps[0]
  const config = [{ initDataTypes: ["cenc"], videoCapabilities: [{ contentType: P.MIME, encryptionScheme: scheme }] }]
  const access = await navigator.requestMediaKeySystemAccess("org.w3.clearkey", config)
  log('requestMediaKeySystemAccess("org.w3.clearkey", ...)', `granted for '${scheme}'`)
  const keys = await access.createMediaKeys()
  await video.setMediaKeys(keys)
  log("createMediaKeys() and video.setMediaKeys()", "resolved")
  const ms = new MediaSource()
  video.src = URL.createObjectURL(ms)
  await new Promise((r) => ms.addEventListener("sourceopen", r, { once: true }))
  const sb = ms.addSourceBuffer(P.MIME)
  video.addEventListener("waitingforkey", () => log("event: waitingforkey", "playback is blocked until a key arrives", true), { once: true })
  video.addEventListener("ended", () => log("event: ended", "the clip played to its end"), { once: true })
  video.addEventListener("encrypted", async (e) => {
    const ev = e as MediaEncryptedEvent
    const data = ev.initData ?? new ArrayBuffer(0)
    log("event: encrypted", `initDataType "${ev.initDataType}", ${data.byteLength} bytes of pssh, starting ${short(hex(data), 24)}`)
    const session = keys.createSession("temporary")
    session.addEventListener("message", async (m) => {
      const text = new TextDecoder().decode((m as MediaKeyMessageEvent).message)
      log("event: message", text)
      await wait(150)
      const reply = P.serveLicense(makeTicket(ticket), text, P.NOW)
      if (reply.status !== 200) { log("license server answers", `HTTP ${reply.status}: ${reply.body}. The page does not call update().`, true); return }
      log("license server answers", `HTTP 200: ${reply.body}`)
      await session.update(new TextEncoder().encode(reply.body))
      log("session.update(license)", "resolved")
    })
    session.addEventListener("keystatuseschange", () => log("event: keystatuseschange", Array.from(session.keyStatuses, ([k, s]) => `${short(hex(k as ArrayBuffer), 12)} is ${s}`).join("; ") || "(empty)"))
    await session.generateRequest(ev.initDataType, data)
  }, { once: true })
  const append = (b: Uint8Array) => new Promise<void>((res, rej) => {
    sb.addEventListener("updateend", () => res(), { once: true })
    sb.addEventListener("error", () => rej(new Error("the SourceBuffer refused the bytes")), { once: true })
    sb.appendBuffer(b as BufferSource)
  })
  await append(get(rep.init) as Uint8Array)
  for (const u of rep.urls) await append(get(u) as Uint8Array)
  if (ms.readyState === "open") ms.endOfStream()
  log("sourceBuffer.appendBuffer(...) x 4", "init segment and 3 media segments handed over, still locked")
  await video.play().catch(() => undefined)
}

function Log({ lines, label }: { lines: Line[]; label: string }) {
  return (
    <ol className="pv-log" aria-label={label}>
      {lines.map((l, i) => <li key={i} className={l.bad ? "is-bad" : undefined}><code>{l.call}</code><span>{l.result}</span></li>)}
    </ol>
  )
}

const subscribe = () => () => {}
const getSupport = (): "yes" | "no" => (typeof MediaSource !== "undefined" && typeof navigator.requestMediaKeySystemAccess === "function" && MediaSource.isTypeSupported(P.MIME) ? "yes" : "no")

export function LivePlay() {
  const support = useSyncExternalStore(subscribe, getSupport, () => "unknown")
  const [scheme, setScheme] = useState<P.Scheme>("cenc")
  const [ticket, setTicket] = useState<Ticket>("good")
  const [run, setRun] = useState(0)
  const [lines, setLines] = useState<Line[]>([])
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (run === 0 || !video.current) return
    let on = true
    play(video.current, scheme, ticket, (l) => on && setLines((x) => [...x, l]), () => on).catch((e: unknown) =>
      on && setLines((x) => [...x, { call: "error", result: `${(e as Error).name}: ${(e as Error).message}`, bad: true }]))
    return () => { on = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run])

  const sim = P.runFault({ id: ticket, label: "", token: () => makeTicket(ticket) }, scheme)
  return (
    <section className="u-panel pv-demo" aria-labelledby="pv-live-h">
      <p className="pv-h" id="pv-live-h">Package, lock, license and play, in this browser</p>
      <p className="u-cap">Every click runs the whole pipeline again from the clear clip. The clip is 3 seconds of a made-up test pattern. Clear Key gives no protection: the key is in the license for anyone to read.</p>
      {support === "no" && <p className="u-err" role="status">This browser cannot play it here (it needs a secure page, Media Source Extensions, Clear Key and VP9 in MP4). Below is what the same steps compute, without a browser player.</p>}
      <div className="pv-ctl">
        <fieldset>
          <legend>Encryption scheme</legend>
          {(["cenc", "cbcs"] as const).map((s) => (
            <label key={s} className="pv-radio"><input type="radio" name="pv-scheme" checked={scheme === s} onChange={() => setScheme(s)} /> {s}</label>
          ))}
        </fieldset>
        <label className="pv-field">Ticket the license server sees
          <select className="pv-sel" value={ticket} onChange={(e) => setTicket(e.target.value as Ticket)}>
            {TICKETS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <button type="button" className="u-btn" disabled={support !== "yes"} onClick={() => { setLines([]); setRun((n) => n + 1) }}>{run === 0 ? "Run the pipeline and play" : "Run it again"}</button>
      </div>
      <div className="pv-cols">
        <div><video key={run} ref={video} className="pv-video" muted playsInline controls aria-label="The clip played from this lesson's own output" /></div>
        <div aria-live="polite">{lines.length > 0 ? <Log lines={lines} label="Calls and events from your browser" /> : <p className="u-cap">Nothing has run yet.</p>}</div>
      </div>
      <details open={support === "no"}>
        <summary>What the steps compute without a browser</summary>
        <ol className="pv-log">{sim.map((s) => <li key={s.name} className={s.ok ? undefined : "is-bad"}><code>{s.name}: {s.ok ? "ok" : "failed"}</code><span>{s.text}</span></li>)}</ol>
      </details>
    </section>
  )
}
