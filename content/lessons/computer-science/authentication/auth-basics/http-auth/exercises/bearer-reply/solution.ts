// The answer of a resource server to a request that needs one scope: [status, WWW-Authenticate value or null]. token is null when no Authorization header came. TOKENS is given above (RFC 6750 sections 3 and 3.1).
function bearerReply(token: string | null, need: string): [number, string | null] {
  const realm = 'Bearer realm="example.com"'
  if (token === null) return [401, realm]
  if (!(token in TOKENS)) return [401, realm + ', error="invalid_token"']
  if (!TOKENS[token].split(" ").includes(need)) return [403, realm + ', error="insufficient_scope", scope="' + need + '"']
  return [200, null]
}
