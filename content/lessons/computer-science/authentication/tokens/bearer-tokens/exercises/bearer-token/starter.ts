// Pull the token out of an Authorization header, or return "" when there is none. The scheme name is not case sensitive.
function bearerToken(header: string): string {
  return "" // not finished: match the word Bearer, one or more spaces, then token characters, and return those characters
}
