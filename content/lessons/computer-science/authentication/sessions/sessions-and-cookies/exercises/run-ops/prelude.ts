// Given to you: IDLE and ABSOLUTE are the two limits in seconds. demoId(n) is the n-th id (a counter that looks random, so results repeat).
// wellFormed(id) is true for exactly 32 lowercase hex characters.
const IDLE = 1800
const ABSOLUTE = 28800
function demoId(n: number): string {
  let s = ""
  for (let j = 0; j < 16; j++) s += ((n * 37 + j * 11 + 5) % 256).toString(16).padStart(2, "0")
  return s
}
function wellFormed(id: string): boolean {
  return /^[0-9a-f]{32}$/.test(id)
}
