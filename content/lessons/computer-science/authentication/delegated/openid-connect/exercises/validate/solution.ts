// Validate an ID token the way OIDC Core 3.1.3.7 asks, in order. Return "accepted", or the first reason to refuse: "malformed", "algorithm", "unknown key", "bad signature", "wrong issuer", "wrong audience", "expired", "nonce mismatch".
function validate(token: string, jwks: { kid: string; x: string; y: string }[], expect: { iss: string; aud: string; nonce: string | null }, now: number): string {
  const parts = token.split(".")
  if (parts.length !== 3) return "malformed"
  let header: any, claims: any
  try { header = JSON.parse(b64urlToText(parts[0])); claims = JSON.parse(b64urlToText(parts[1])) } catch { return "malformed" }
  if (typeof header !== "object" || header === null || typeof claims !== "object" || claims === null) return "malformed"
  if (header.alg !== "ES256") return "algorithm"
  const key = jwks.find((k) => k.kid === header.kid)
  if (!key) return "unknown key"
  if (!signatureOk(parts[0] + "." + parts[1], parts[2], key)) return "bad signature"
  if (claims.iss !== expect.iss) return "wrong issuer"
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (!audiences.length || audiences.some((a: unknown) => a !== expect.aud) || (claims.azp !== undefined && claims.azp !== expect.aud)) return "wrong audience"
  if (!Number.isInteger(claims.exp) || now >= claims.exp + 30) return "expired"
  if (expect.nonce === null || claims.nonce !== expect.nonce) return "nonce mismatch"
  return "accepted"
}
