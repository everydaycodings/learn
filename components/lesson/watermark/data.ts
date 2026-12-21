// The lesson's running example, built once from lib/watermark.ts so every figure shows the same numbers.
import {
  ALPHA, KEY, W, H, addNoise, blank, blur, brighten, cut, detect, embed, halveAndBack, jpegGray, makeGray, remove, roundTo, thresholdFor, threshold, type Gray,
} from "@/lib/watermark"

export const gray = makeGray()
export { W, H }
export const LIMIT = threshold(ALPHA)
export const marked = (strength: number, key = KEY) => embed(gray.px, key, strength)
export const zOf = (px: number[], key = KEY, w = W, h = H, ox = 0, oy = 0) => detect(px, w, h, key, ox, oy, W).z
export const f2 = (n: number) => n.toFixed(2)

export type Attack = { id: string; label: string; short: string; pic: Gray; z: number; limit: number; note?: string }

/** Every attack of the lesson on a picture marked with `strength`, with the score the detector gives afterwards. */
export function runAttacks(strength: number, key = KEY): Attack[] {
  const m: Gray = { ...gray, px: marked(strength, key) }
  const px = (p: number[]): Gray => ({ ...gray, px: p })
  const rows: { id: string; label: string; short: string; pic: Gray; z?: number; limit?: number; note?: string }[] = []
  const add = (id: string, label: string, short: string, pic: Gray, extra: { z?: number; limit?: number; note?: string } = {}) => rows.push({ id, label, short, pic, ...extra })
  add("none", "Nothing done", "As marked", m)
  add("bright", "Brightened by 40", "Brighter by 40", px(brighten(m.px, 40)))
  add("noise16", "Noise of up to 16 added", "Noise up to 16", px(addNoise(m.px, 16)))
  add("noise32", "Noise of up to 32 added", "Noise up to 32", px(addNoise(m.px, 32)))
  add("noise48", "Noise of up to 48 added", "Noise up to 48", px(addNoise(m.px, 48)))
  add("round16", "Rounded to multiples of 16", "Rounded to 16", px(roundTo(m.px, 16)))
  add("round32", "Rounded to multiples of 32", "Rounded to 32", px(roundTo(m.px, 32)))
  add("jpeg90", "JPEG, quality 90", "JPEG 90", jpegGray(m, 90))
  add("jpeg50", "JPEG, quality 50", "JPEG 50", jpegGray(m, 50))
  add("half", "Right half painted grey", "Half painted over", px(blank(m.px, W, W / 2, 0, W, H)))
  const c = cut(m, 3, 2, 40, 24)
  add("cut-unknown", "Cut by (3, 2), detector does not know", "Cut, offset unknown", c, { z: zOf(c.px, key, 40, 24) })
  add("cut-known", "Cut by (3, 2), detector knows", "Cut, offset known", c, { z: zOf(c.px, key, 40, 24, 3, 2) })
  let best = -99, at = [0, 0]
  for (let oy = 0; oy < 5; oy++) for (let ox = 0; ox < 5; ox++) { const z = zOf(c.px, key, 40, 24, ox, oy); if (z > best) { best = z; at = [ox, oy] } }
  add("cut-search", "Cut by (3, 2), detector tries 25 offsets", "Cut, 25 offsets tried", c, { z: best, limit: thresholdFor(ALPHA, 25), note: `best at (${at[0]}, ${at[1]})` })
  add("resize", "Half size, then back", "Half size and back", halveAndBack(m))
  add("blur", "Blurred (3 by 3 mean)", "Blurred", blur(m))
  add("remove", "Mark taken out by someone with the key", "Removed with the key", px(remove(m.px, key, strength)))
  const flipped: number[] = []
  for (let y = H - 1; y >= 0; y--) for (let x = 0; x < W; x++) flipped.push(gray.px[y * W + x])
  add("forge", "The same mark added to a different picture", "Forged on another picture", px(embed(flipped, key, strength)))
  return rows.map((r) => ({ ...r, z: r.z ?? zOf(r.pic.px, key, r.pic.w, r.pic.h), limit: r.limit ?? LIMIT }))
}
