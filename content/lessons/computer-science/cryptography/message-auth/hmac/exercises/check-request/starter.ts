// Check a webhook. The sender signed `${timestamp}.${body}`. Return "accepted", "bad signature" or "too old".
// Given to you: hmacHex(secret, text) and sameText(a, b), a comparison that takes the same time wherever the texts differ.
function checkRequest(secret: string, body: string, timestamp: number, signature: string, now: number): string {
  return "accepted" // replace this
}
