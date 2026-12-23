// How many times the suffix appears in the reply body (lines separated by line breaks), or 0 when it is not there.
function findCount(body: string, suffix: string): number {
  for (const line of body.split("\n")) {
    if (!line.includes(":")) continue // an empty reply has one blank line
    const [s, count] = parseLine(line)
    if (s === suffix.toUpperCase()) return count
  }
  return 0
}
