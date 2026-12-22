// Alice's answer to a challenge: HMAC of "example.com|<user>|<nonce>" under the shared secret. hmacHex is given above.
function answerFor(secret: string, user: string, nonce: string): string {
  return hmacHex(secret, "example.com|" + user + "|" + nonce)
}
