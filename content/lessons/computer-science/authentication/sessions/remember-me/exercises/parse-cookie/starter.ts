// Return [selector, validator] for a well-formed cookie value, or null. A selector is 12 lowercase hex characters and a validator is 64, with one colon between.
function parseCookie(value: string): string[] | null {
  return value.split(":") // not finished: refuse anything that is not 12 hex characters, a colon, 64 hex characters
}
