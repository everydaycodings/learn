// Turn an auth-param value into its text: remove the surrounding quotes and the backslashes in front of escaped characters. A value without quotes is returned as it is.
function unquote(value: string): string {
  if (value.length < 2 || value[0] !== '"' || value[value.length - 1] !== '"') return value
  let out = ""
  for (let i = 1; i < value.length - 1; i++) {
    if (value[i] === "\\") i++
    out += value[i]
  }
  return out
}
