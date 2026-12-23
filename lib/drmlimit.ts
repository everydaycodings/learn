// "What DRM cannot do": a toy store whose license server closes, and a table of what each defence stops.
// Every number is made up for the course. Day numbers count from the day Alice's film was added to the store.
import { STREAM_LIMIT } from "./licserver.ts"

// ---- Part 1: a store closes its license server ----
export const SHUTDOWN = 100 // the day the store's license server stops answering (made up)
export type Kind = "stream" | "stored" | "free"
/** lastOnline: the last day the device asked the server for a license, -1 for never. ttl: days one stored license lasts, 0 for no end. */
export type Purchase = { id: string; name: string; kind: Kind; lastOnline: number; ttl: number }

export const PURCHASES: Purchase[] = [
  { id: "stream", name: "Lighthouse, streamed", kind: "stream", lastOnline: -1, ttl: 0 },
  { id: "offline30", name: "Offline copy, 30-day license, renewed on day 95", kind: "stored", lastOnline: 95, ttl: 30 },
  { id: "offline-open", name: "Offline copy, license with no end, fetched on day 60", kind: "stored", lastOnline: 60, ttl: 0 },
  { id: "newphone", name: "Same purchase on a new phone, first opened on day 110", kind: "stored", lastOnline: -1, ttl: 0 },
  { id: "free", name: "A DRM-free file", kind: "free", lastOnline: -1, ttl: 0 },
]

/** The first day the purchase no longer plays, or -1 if it never stops. */
export function firstDarkDay(kind: Kind, shutdown: number, lastOnline: number, ttl: number): number {
  if (kind === "free") return -1
  if (kind === "stream" || lastOnline < 0) return shutdown // needs the server for every play, or never got a license
  if (ttl === 0) return -1
  return Math.max(shutdown, lastOnline + ttl)
}

/** Does it play on this day? Before the shutdown the server answers, so everything plays. After it, only what is already on the device. */
export function playsOn(day: number, shutdown: number, end: number): boolean {
  if (day < shutdown) return true
  return end === -1 || day < end
}

export const plays = (p: Purchase, day: number, shutdown = SHUTDOWN) => playsOn(day, shutdown, firstDarkDay(p.kind, shutdown, p.lastOnline, p.ttl))

export const DAYS = [99, 100, 124, 125, 130]

/** One line per purchase, the text the listing prints. */
export function tableLines(): string[] {
  return PURCHASES.map((p) => {
    const e = firstDarkDay(p.kind, SHUTDOWN, p.lastOnline, p.ttl)
    return `${p.id.padEnd(13)}: stops on day ${e === -1 ? "never" : e}; ` + DAYS.map((d) => `${d}:${plays(p, d) ? "yes" : "no"}`).join(" ")
  })
}

// ---- Part 2: the delay ----
/** Days of a title's sales window that passed before the first public break. */
export const protectedDays = (release: number, broken: number, window: number) => Math.max(0, Math.min(broken, release + window) - release)

// ---- Part 3: what each defence stops ----
export type Effect = "stops" | "limits" | "traces" | "may trace" | "none"
export const ORDER: Effect[] = ["stops", "limits", "traces", "may trace", "none"]
export const strongest = (cells: string[]): string => ORDER.find((e) => cells.includes(e)) ?? "none"

export const DEFENCES = [
  { id: "enc", name: "Encrypted files", says: "the file alone is noise without the content key" },
  { id: "lic", name: "License server checks", says: `entitlement, and at most ${STREAM_LIMIT} screens at once` },
  { id: "cdm", name: "Hardware-backed CDM", says: "keys and decoding inside protected hardware, not plain software" },
  { id: "hdcp", name: "Output protection on the cable", says: "HDCP: the link to the screen is encrypted too" },
  { id: "rev", name: "Revoking a broken device", says: "no new licenses for it, but old ones stay valid" },
  { id: "mark", name: "Forensic watermark", says: "a mark in the picture that names the session" },
]

export const THREATS = [
  { id: "copy", name: "Copying the downloaded files to a friend's device" },
  { id: "share", name: "Sharing one account on many screens" },
  { id: "swcdm", name: "A software-only CDM that someone has broken" },
  { id: "cable", name: "Recording the cable between device and screen" },
  { id: "camera", name: "A camera pointed at the screen" },
]

// Effect of one defence on one threat, in the order of DEFENCES. Each row follows what the earlier lessons showed.
export const EFFECT: Record<string, Effect[]> = {
  //          enc       lic       cdm       hdcp      rev       mark
  copy: ["stops", "stops", "none", "none", "none", "none"],
  share: ["none", "limits", "none", "none", "none", "traces"],
  swcdm: ["none", "none", "limits", "none", "limits", "traces"],
  cable: ["none", "none", "none", "limits", "none", "traces"],
  camera: ["none", "none", "none", "none", "none", "may trace"],
}

export const cell = (threat: string, defence: string): Effect => EFFECT[threat][DEFENCES.findIndex((d) => d.id === defence)]

/** What the switched-on defences achieve against one threat. */
export const against = (threat: string, on: string[]): Effect =>
  strongest(DEFENCES.filter((d) => on.includes(d.id)).map((d) => cell(threat, d.id))) as Effect

export const WORDS: Record<Effect, string> = {
  stops: "stopped",
  limits: "made harder, not stopped",
  traces: "not prevented, but a copy can be traced to an account",
  "may trace": "not prevented, and a copy may be traced if the mark survives the recording",
  none: "nothing in the list helps",
}
