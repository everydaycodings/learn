// pad: the whole book. used: how many bytes from the front are spent. n: bytes wanted.
// Return { key, used } with the new count, or null if the book does not have n bytes left.
function takePad(pad: number[], used: number, n: number): { key: number[]; used: number } | null {
  if (used + n > pad.length) return null
  return { key: pad.slice(used, used + n), used: used + n }
}
