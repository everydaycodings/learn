// Say whether the person must type their password again. Sensitive actions need a login from fewer than 300 seconds ago.
function needsReauth(action: string, secondsSinceLogin: number): boolean {
  const sensitive = ["change_password", "change_email", "add_factor", "remove_factor", "link_provider", "unlink_provider", "delete_account"]
  return secondsSinceLogin >= 300 // not finished: only the sensitive actions ask
}
