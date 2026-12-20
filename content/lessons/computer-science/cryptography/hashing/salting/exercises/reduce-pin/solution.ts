// Turn a hash (64 hex characters) into a PIN: the first 8 hex characters as a number, plus col,
// remainder after dividing by 10000, written as exactly 4 characters.
function reducePin(hash: string, col: number): string {
  const n = (parseInt(hash.slice(0, 8), 16) + col) % 10000
  return String(n).padStart(4, "0")
}
