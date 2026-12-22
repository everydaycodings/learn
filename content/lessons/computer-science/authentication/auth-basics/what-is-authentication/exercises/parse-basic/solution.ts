// Read an HTTP Basic header such as "Basic YWxpY2U6..." and return [user, password], or null when it is not valid Basic. b64decode is given above.
function parseBasic(header: string): string[] | null {
  if (!header.startsWith("Basic ")) return null
  const text = b64decode(header.slice(6))
  if (text === null || !text.includes(":")) return null
  const i = text.indexOf(":")
  return [text.slice(0, i), text.slice(i + 1)]
}
