// Check a login answer. Return "unknown challenge" if the nonce was never issued, "already used" if it was spent, "bad response" if the answer is wrong, else "accepted".
// Answers are made as hmacHex(secret, "example.com|" + user + "|" + nonce). hmacHex and sameText are given above.
function checkLogin(secret: string, user: string, issued: string[], used: string[], nonce: string, response: string): string {
  if (!issued.includes(nonce)) return "unknown challenge"
  if (used.includes(nonce)) return "already used"
  const expected = hmacHex(secret, "example.com|" + user + "|" + nonce)
  if (!sameText(expected, response)) return "bad response"
  return "accepted"
}
