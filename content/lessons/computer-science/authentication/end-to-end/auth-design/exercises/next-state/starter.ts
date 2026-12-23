// Say which state an account ends in after an event, or "refused". States: unverified, active, locked, deleted.
function nextState(state: string, event: string): string {
  if (event === "verify_email") return state === "unverified" ? "active" : "refused"
  if (event === "lock") return state === "active" ? "locked" : "refused"
  if (event === "unlock") return state === "locked" ? "active" : "refused"
  if (event === "delete_account") return "deleted" // not finished: which state may not be deleted again?
  const same = ["change_password", "reset_password", "change_email", "add_factor", "remove_factor", "link_provider", "unlink_provider"]
  return same.includes(event) ? state : "refused" // not finished: in which states may these happen?
}
