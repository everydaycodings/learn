// Return the key a relying party stores an account under: the issuer and the sub of the token, joined with a bar. Never the email.
function accountKey(claims: { iss: string; sub: string; email?: string }): string {
  return `${claims.iss}|${claims.sub}`
}
