// List the session ids to end. change_password, change_email, remove_factor: all but the current one. reset_password, lock, delete_account: all. Anything else: none.
function revokeWhich(event: string, ids: string[], current: string): string[] {
  if (["reset_password", "lock", "delete_account"].includes(event)) return ids
  if (["change_password", "change_email", "remove_factor"].includes(event)) return ids.filter((id) => id !== current)
  return []
}
