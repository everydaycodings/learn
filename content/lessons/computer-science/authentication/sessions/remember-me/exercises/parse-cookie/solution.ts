// Return [selector, validator] for a well-formed cookie value, or null. A selector is 12 lowercase hex characters and a validator is 64, with one colon between.
function parseCookie(value: string): string[] | null {
  if (!/^[0-9a-f]{12}:[0-9a-f]{64}$/.test(value)) return null
  return value.split(":")
}
