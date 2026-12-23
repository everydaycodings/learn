// Facts for the figures, all computed from lib/protect.ts so the page and the checks cannot disagree.
import * as P from "@/lib/protect"
import { flat, readTree } from "@/lib/fmp4"
import { walkBoxes } from "@/lib/cencbox"

export const hex = (b: ArrayLike<number>, n = b.length) => Array.from({ length: Math.min(n, b.length) }, (_, i) => b[i].toString(16).padStart(2, "0")).join("")
export const CENC = P.protect(P.CLEAR, "cenc")
export const CBCS = P.protect(P.CLEAR, "cbcs")
export const sizes = (p: P.Packaged) => p.segments.map((s) => s.length)
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)

export const CLEAR_SEG = P.readClear(P.CLEAR.init, P.CLEAR.segments[0])
export const SAMPLE0 = CLEAR_SEG.samples[0].bytes
export const IV0 = hex(P.sampleIv(0))
export const LOCKED0 = readLocked(CENC, 0, 0)

/** The first sample of a segment, as it sits in the protected file. */
function readLocked(p: P.Packaged, seg: number, sample: number): number[] {
  const file = [...p.init, ...p.segments[seg]]
  const moof = walkBoxes(Array.from(p.segments[seg])).find((x) => x.type === "moof")!
  const start = p.init.length + moof.start + moof.size + 8
  const lens = CLEAR_SEG.samples.map((s) => s.bytes.length)
  const at = start + sum(lens.slice(0, sample))
  return file.slice(at, at + lens[sample])
}

export type Row = { depth: number; type: string; size: number; note?: string }
/** The boxes of a file down to a depth, with their sizes. */
export function rows(b: Uint8Array, maxDepth: number): Row[] {
  return flat(readTree(b).nodes).filter((x) => x.depth <= maxDepth).map((x) => ({ depth: x.depth, type: x.node.type, size: x.node.size }))
}
/** Boxes the walk does not open (inside a sample entry): found by name. */
export function inside(b: Uint8Array, type: string): { size: number } | null {
  const t = String.fromCharCode(...type.split("").map((c) => c.charCodeAt(0)))
  for (let i = 4; i + 4 <= b.length; i++) if (String.fromCharCode(...b.slice(i, i + 4)) === t) return { size: (b[i - 4] << 24 | b[i - 3] << 16 | b[i - 2] << 8 | b[i - 1]) >>> 0 }
  return null
}
export const trafRows = (seg: Uint8Array): Row[] =>
  walkBoxes(Array.from(seg)).filter((x) => x.depth > 0 && x.type !== "traf").map((x) => ({ depth: x.depth - 1, type: x.type, size: x.size }))

export const PROT = P.readProtection(CENC.init)
export const MPD = P.buildMpd(CENC, "cenc")
export const GOOD = P.ticket("alice", P.KID, "alice-phone", P.NOW)
export const LICENSE = P.serveLicense(GOOD, P.REQUEST, P.NOW)

export type Stage = { id: string; name: string; short: string; takes: string; makes: string; value: string; href: string; lesson: string }
const total = (p: P.Packaged) => p.init.length + sum(sizes(p))
export const STAGES: Stage[] = [
  { id: "package", name: "Package", short: "cut the clip into an init segment and media segments",
    takes: "3 seconds of a made-up test pattern (not the film), as video frames.",
    makes: `An init segment of ${P.CLEAR.init.length} bytes and 3 media segments of ${P.CLEAR.segments.map((s) => s.length).join(", ")} bytes, 8 samples each.`,
    value: `init segment ${P.CLEAR.init.length} bytes, 3 media segments`, href: "/learn/computer-science/drm/adaptive-streaming/fragmented-mp4", lesson: "Inside an MP4" },
  { id: "encrypt", name: "Encrypt", short: "lock every sample with the content key",
    takes: `The ${CLEAR_SEG.samples.length} samples of each segment, and the content key.`,
    makes: `The same samples, the same sizes, unreadable. Sample 0 of segment 1 starts ${hex(SAMPLE0, 8)} and leaves as ${hex(LOCKED0, 8)}.`,
    value: `sample 0, IV ${IV0}: ${hex(SAMPLE0, 8)} becomes ${hex(LOCKED0, 8)}`, href: "/learn/computer-science/drm/cenc/cenc-boxes", lesson: "Common Encryption boxes" },
  { id: "boxes", name: "Describe", short: "write the boxes that say how it is locked",
    takes: "The key ID, the IV of every sample, and the name of the scheme.",
    makes: `In the init segment: boxes that name the key ID, one of them a pssh of ${inside(CENC.init, "pssh")!.size} bytes. In each media segment: three boxes that list the IV of every sample, ${P.addedBytes(8)} bytes more.`,
    value: `init ${P.CLEAR.init.length} -> ${CENC.init.length} bytes, each segment ${P.addedBytes(8)} bytes larger`, href: "/learn/computer-science/drm/cenc/cenc-boxes", lesson: "Common Encryption boxes" },
  { id: "manifest", name: "Announce", short: "write the manifest a player reads first",
    takes: "The segment list, the codec, the key ID and where the license server is.",
    makes: `A DASH manifest of ${MPD.length} characters: 3 segments of 1 second, the default key ID, and a ContentProtection element that names the license server.`,
    value: `manifest.mpd, ${MPD.split("\n").length - 1} lines, ${P.SECONDS} s`, href: "/learn/computer-science/drm/adaptive-streaming/manifests", lesson: "Manifests" },
  { id: "license", name: "License", short: "answer a request with a key, after checking a ticket",
    takes: "A ticket from the film service, and a request that names the key ID.",
    makes: `A license of ${LICENSE.body.length} bytes: the key in a short JSON text. A bad ticket, a key the ticket does not cover or an unknown key gets 401, 403 or 404 and no key.`,
    value: `HTTP ${LICENSE.status}, ${LICENSE.body.length} bytes`, href: "/learn/computer-science/drm/license-flow/license-servers", lesson: "Inside a license server" },
  { id: "play", name: "Play", short: "let the browser fetch, ask, decrypt and show",
    takes: "The manifest, the segments and the license.",
    makes: "Frames on the screen. The page never sees the key: the browser's Clear Key module does the decrypting.",
    value: `${total(CENC)} bytes fetched, ${sum(sizes(CENC)) - sum(sizes(P.CLEAR))} more than the clear clip`, href: "/learn/computer-science/drm/license-flow/eme-api", lesson: "The EME API" },
]
