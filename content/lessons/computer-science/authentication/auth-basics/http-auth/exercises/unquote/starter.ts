// Turn an auth-param value into its text: remove the surrounding quotes and the backslashes in front of escaped characters. A value without quotes is returned as it is.
function unquote(value: string): string {
  return value // not finished: only a value that starts and ends with a quote needs work, and a backslash means "take the next character as it is"
}
