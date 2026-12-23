// Judge a nonce count. last is the highest count accepted so far for this nonce. nc must be exactly 8 lower-case hex digits and above zero. Return "bad" if it is not, "replay" if it is not above last, else "ok".
function checkNc(last: number, nc: string): string {
  if (!/^[0-9a-f]{8}$/.test(nc) || parseInt(nc, 16) === 0) return "bad"
  return parseInt(nc, 16) > last ? "ok" : "replay"
}
