// Fixed window: given the count and when the window began, decide whether this attempt is allowed and return [allowed, count, windowStart].
function rateStep(count: number, windowStart: number, now: number, limit: number, window: number): [boolean, number, number] {
  if (count === 0 || now - windowStart >= window) return [true, 1, now]
  if (count >= limit) return [false, count, windowStart]
  return [true, count + 1, windowStart]
}
