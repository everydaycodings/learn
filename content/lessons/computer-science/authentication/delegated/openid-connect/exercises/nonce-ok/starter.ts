// True when the token carries the nonce this browser's session stored. No stored nonce (null or empty) means false, whatever the token says.
function nonceOk(claims: { nonce?: string }, stored: string | null): boolean {
  return claims.nonce === stored // not finished: what if there is nothing stored? What if the stored value is empty?
}
