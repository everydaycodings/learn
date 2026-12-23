// The Digest response for qop=auth with SHA-256: H(HA1:nonce:nc:cnonce:qop:HA2), where HA1 = H(user:realm:password) and HA2 = H(method:uri). sha256hex is given above.
function digestResponse(user: string, realm: string, password: string, method: string, uri: string, nonce: string, nc: string, cnonce: string): string {
  const ha1 = sha256hex(`${user}:${realm}:${password}`)
  const ha2 = sha256hex(`${method}:${uri}`)
  return sha256hex(`${ha1}:${nonce}:${nc}:${cnonce}:auth:${ha2}`)
}
