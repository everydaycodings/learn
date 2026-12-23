// The answer of a resource server to a request that needs one scope: [status, WWW-Authenticate value or null]. token is null when no Authorization header came. TOKENS is given above (RFC 6750 sections 3 and 3.1).
function bearerReply(token: string | null, need: string): [number, string | null] {
  return [200, null] // not finished: three failures (no token, unknown token, token without the scope) each have a status and a challenge
}
