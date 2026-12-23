// A row says {used, expires, device}. Answer "ok", or the first reason to refuse, in this order: "used", "expired" (dead from the second expires), "device" (the browser does not match).
function confirm(row: { used: boolean; expires: number; device: string }, device: string, now: number): string {
  if (row.used) return "used"
  if (now >= row.expires) return "expired"
  if (row.device !== device) return "device"
  return "ok"
}
