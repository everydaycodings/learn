// Given to you: findCount(body, suffix) returns how many times the upper-case suffix is in the reply, or 0.
function findCount(body: string, suffix: string): number {
  for (const line of body.split("\n")) {
    const [s, count] = line.trim().split(":")
    if (s.toUpperCase() === suffix) return Number(count)
  }
  return 0
}
