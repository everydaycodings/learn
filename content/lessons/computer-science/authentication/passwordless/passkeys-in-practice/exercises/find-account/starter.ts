// A sign-in answer names a credential id and a user handle. Return the name of the account they point to, or "" when they do not agree.
// accounts looks like { alice: { handle: "aa", creds: ["01", "02"] }, bob: { handle: "bb", creds: ["03"] } }
function findAccount(accounts: Record<string, { handle: string; creds: string[] }>, credId: string, handle: string | null): string {
  for (const [name, acc] of Object.entries(accounts)) {
    if (acc.creds.includes(credId)) return name // not finished: the user handle in the answer must also belong to this account
  }
  return ""
}
