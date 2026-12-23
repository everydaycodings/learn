// Say whether a response answers a login we started. Return "ok", "unsolicited" (no InResponseTo and IdP-initiated logins are off) or "unknown request".
function replyCheck(inResponseTo: string | null, pending: string[], allowUnsolicited: boolean): string {
  if (inResponseTo === null) return allowUnsolicited ? "ok" : "unsolicited"
  return pending.includes(inResponseTo) ? "ok" : "unknown request"
}
