// Check a code the user typed. Try each step from now-window to now+window (a step is 30 seconds).
// A match at or below lastStep was already used: answer "replay". A new match is "accepted". No match is "wrong".
// Given to you: hotp(key, counter), which makes the 6-digit code for one step, and sameText(a, b).
function verifyCode(key: string, code: string, now: number, lastStep: number, window: number): string {
  const here = Math.floor(now / 30)
  let replay = false
  for (let step = here - window; step <= here + window; step++) {
    if (!sameText(hotp(key, step), code)) continue
    if (step > lastStep) return "accepted"
    replay = true
  }
  return replay ? "replay" : "wrong"
}
