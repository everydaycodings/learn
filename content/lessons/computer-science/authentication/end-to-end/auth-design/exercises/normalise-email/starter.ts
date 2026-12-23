// Make the key for the unique email column: compatibility-normalise, trim, lower-case. Keep "+tag" as it is.
function normaliseEmail(email: string): string {
  return email.toLowerCase() // not finished: what else can make two spellings of one mailbox differ? (spaces, full-width letters)
}
