// Turn token bytes into text: the label rst_ followed by each byte as two lower-case hex characters.
function tokenText(bytes: number[]): string {
  return "rst_" + bytes.map((b) => b.toString(16).padStart(2, "0")).join("")
}
