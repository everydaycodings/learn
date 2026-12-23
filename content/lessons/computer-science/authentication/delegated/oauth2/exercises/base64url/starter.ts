// Write bytes as base64url text without padding: the usual base64 with "-" for "+", "_" for "/", and no "=" at the end.
// Given to you: btoa(text) writes text as ordinary base64, and String.fromCharCode turns byte numbers into text.
function base64url(bytes: number[]): string {
  return btoa(String.fromCharCode(...bytes)) // not finished: which three things differ between base64 and base64url?
}
