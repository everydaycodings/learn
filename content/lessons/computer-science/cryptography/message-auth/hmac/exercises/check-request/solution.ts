// Check a webhook. The sender signed `${timestamp}.${body}`. Return "accepted", "bad signature" or "too old".
// Given to you: hmacHex(secret, text) and sameText(a, b), a comparison that takes the same time wherever the texts differ.
function checkRequest(secret: string, body: string, timestamp: number, signature: string, now: number): string {
  const expected = hmacHex(secret, `${timestamp}.${body}`)
  if (!sameText(expected, signature)) return "bad signature"
  if (Math.abs(now - timestamp) > 300) return "too old"
  return "accepted"
}
