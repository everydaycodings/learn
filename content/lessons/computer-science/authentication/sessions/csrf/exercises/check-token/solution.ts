// Say whether a submitted token matches the one stored for the session. Refuse a missing or empty token, and compare without stopping at the first difference.
function checkToken(expected: string, got: string | null): boolean {
  if (got === null || got === "" || expected === "" || expected.length !== got.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i)
  return diff === 0
}
