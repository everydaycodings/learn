// Given to you: sameText(a, b) compares two strings without stopping at the first difference.
// expectedTag is what the server computed itself: the HMAC of alice's session id and the random part of the submitted token.
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
