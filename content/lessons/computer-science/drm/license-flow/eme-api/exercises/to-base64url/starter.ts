// Turn standard base64 text into base64url without padding: swap the two characters that differ, and drop the = at the end.
function toBase64url(b64: string): string {
  return b64 // not finished: which two characters differ in base64url, and what happens to the = at the end?
}
