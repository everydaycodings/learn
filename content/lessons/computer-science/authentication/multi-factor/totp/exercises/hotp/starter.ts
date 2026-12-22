// The one-time code for a counter: HMAC-SHA-1 of the counter's 8 bytes, truncated, cut to `digits` digits, with leading zeros kept.
// Given to you: toBytes(text), hmacSha1(key, message), counterBytes(counter) and truncate(digest). key is plain ASCII text.
function hotp(key: string, counter: number, digits: number): string {
  const digest = hmacSha1(toBytes(key), counterBytes(counter))
  return "" // not finished: truncate it, keep the last `digits` digits, and pad with zeros
}
