// Run these calls in order on one new temporary session and return "ok" or "InvalidStateError" for each: generateRequest works once; update and remove need a request first; close needs one too but may be repeated; nothing works on a closed session except close.
function sessionCalls(calls: string[]): string[] {
  let requested = false
  let closed = false
  return calls.map((call) => {
    if (call === "close" && closed) return "ok"
    if (closed) return "InvalidStateError"
    if (call === "generateRequest") {
      if (requested) return "InvalidStateError"
      requested = true
      return "ok"
    }
    if (!requested) return "InvalidStateError"
    if (call === "close") closed = true
    return "ok"
  })
}
