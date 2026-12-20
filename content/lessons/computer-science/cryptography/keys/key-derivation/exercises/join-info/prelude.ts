function utf8(text: string): number[] {
  return Array.from(new TextEncoder().encode(text))
}
