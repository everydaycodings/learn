// True when every audience in the token is our client id, and azp (if the token has one) is our client id too.
function audienceOk(claims: { aud?: string | string[]; azp?: string }, client: string): boolean {
  const list = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  return list.length > 0 && list.every((a) => a === client) && (claims.azp === undefined || claims.azp === client)
}
