// Replace each number from 0 to 63 by its character in ALPHABET (given to you), and join them.
function toChars(sextets: number[]): string {
  return sextets.map((s) => "?").join("") // replace the ? with a lookup
}
