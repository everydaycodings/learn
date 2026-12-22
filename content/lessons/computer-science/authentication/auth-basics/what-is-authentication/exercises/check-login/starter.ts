// Check a login answer. Return "unknown challenge" if the nonce was never issued, "already used" if it was spent, "bad response" if the answer is wrong, else "accepted".
// Answers are made as hmacHex(secret, "example.com|" + user + "|" + nonce). hmacHex and sameText are given above.
function checkLogin(secret: string, user: string, issued: string[], used: string[], nonce: string, response: string): string {
  return "accepted" // not finished: three refusals come before the acceptance
}
