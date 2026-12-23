// Return "type size" for each box in the file, from the start. If a header cannot be right, add "stopped" and quit.
function listBoxes(bytes: number[]): string[] {
  const out: string[] = []
  let pos = 0
  while (pos < bytes.length) {
    const size = boxSize(bytes, pos, bytes.length)
    if (size < 0) {
      out.push("stopped")
      break
    }
    out.push(fourcc(bytes, pos + 4) + " " + size)
    pos += size
  }
  return out
}
