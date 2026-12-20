function shiftLetter(ch: string, k: number): string {
  return String.fromCharCode(65 + (((ch.charCodeAt(0) - 65 + k) % 26) + 26) % 26)
}
