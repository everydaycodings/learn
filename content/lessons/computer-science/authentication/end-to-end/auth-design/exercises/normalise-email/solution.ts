// Make the key for the unique email column: compatibility-normalise, trim, lower-case. Keep "+tag" as it is.
function normaliseEmail(email: string): string {
  return email.normalize("NFKC").trim().toLowerCase()
}
