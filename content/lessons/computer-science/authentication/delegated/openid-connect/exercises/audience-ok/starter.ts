// True when every audience in the token is our client id, and azp (if the token has one) is our client id too.
function audienceOk(claims: { aud?: string | string[]; azp?: string }, client: string): boolean {
  const list = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  return list.includes(client) // not finished: what about the other entries of the list, and azp?
}
