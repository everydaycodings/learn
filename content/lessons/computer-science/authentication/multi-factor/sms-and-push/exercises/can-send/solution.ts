// May we send another code? `sends` lists the times of earlier sends, oldest first.
// Answer "too-soon" if the last send was less than GAP seconds ago, "limit" if PER_HOUR sends happened in the last 3600 seconds, else "ok".
// Given to you: GAP and PER_HOUR.
function canSend(sends: number[], now: number): string {
  if (sends.length > 0 && now - sends[sends.length - 1] < GAP) return "too-soon"
  if (sends.filter((t) => now - t < 3600).length >= PER_HOUR) return "limit"
  return "ok"
}
