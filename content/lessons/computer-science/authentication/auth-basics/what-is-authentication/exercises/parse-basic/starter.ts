// Read an HTTP Basic header such as "Basic YWxpY2U6..." and return [user, password], or null when it is not valid Basic. b64decode is given above.
function parseBasic(header: string): string[] | null {
  return null // not finished: check the scheme, decode, then split user from password
}
