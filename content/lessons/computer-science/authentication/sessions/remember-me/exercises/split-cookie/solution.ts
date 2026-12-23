// Cut a remember-me cookie value at the colon: [selector, validator].
function splitCookie(value: string): string[] {
  return value.split(":")
}
