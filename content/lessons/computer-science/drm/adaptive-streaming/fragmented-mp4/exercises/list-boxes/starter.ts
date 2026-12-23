// Return "type size" for each box in the file, from the start. If a header cannot be right, add "stopped" and quit.
// boxSize and fourcc are given above.
function listBoxes(bytes: number[]): string[] {
  const out: string[] = []
  let pos = 0
  while (pos < bytes.length) {
    const size = boxSize(bytes, pos, bytes.length)
    // not finished: what do you do when size is -1? And otherwise, what do you add to out, and how far do you move?
    break
  }
  return out
}
