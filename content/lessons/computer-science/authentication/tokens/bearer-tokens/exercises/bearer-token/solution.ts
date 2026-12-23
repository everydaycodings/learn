// Pull the token out of an Authorization header, or return "" when there is none. The scheme name is not case sensitive.
function bearerToken(header: string): string {
  const m = /^Bearer +([A-Za-z0-9\-._~+/]+=*)$/i.exec(header)
  return m ? m[1] : ""
}
