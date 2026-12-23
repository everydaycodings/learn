// Hide the values of password, token and code in a log line such as "POST /reset?token=abc&x=1".
function redactLine(line: string): string {
  return line.replace(/\b(password|token|code)=[^&\s]+/g, "$1=[redacted]")
}
