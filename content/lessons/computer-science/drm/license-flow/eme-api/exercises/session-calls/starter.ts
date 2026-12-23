// Run these calls in order on one new temporary session and return "ok" or "InvalidStateError" for each: generateRequest works once; update and remove need a request first; close needs one too but may be repeated; nothing works on a closed session except close.
function sessionCalls(calls: string[]): string[] {
  return calls.map(() => "ok") // not finished: keep two flags, requested and closed, and check them before each call
}
