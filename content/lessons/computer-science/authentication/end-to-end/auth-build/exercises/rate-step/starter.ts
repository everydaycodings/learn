// Fixed window: given the count and when the window began, decide whether this attempt is allowed and return [allowed, count, windowStart].
function rateStep(count: number, windowStart: number, now: number, limit: number, window: number): [boolean, number, number] {
  if (count === 0 || now - windowStart >= window) return [true, 1, now]
  return [true, count + 1, windowStart] // not finished: what happens at the limit?
}
