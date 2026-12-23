// Hide the values of password, token and code in a log line such as "POST /reset?token=abc&x=1".
function redactLine(line: string): string {
  return line.replace(/\b(token)=[^&\s]+/g, "$1=[redacted]") // not finished: which other keys carry secrets?
}
