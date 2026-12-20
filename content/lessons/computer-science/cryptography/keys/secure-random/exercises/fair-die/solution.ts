// Turn random bytes into one fair die roll, 1 to 6, using rejection. Return null if no byte is usable.
function fairDie(bytes: number[]): number | null {
  for (const b of bytes) {
    if (b < 252) return (b % 6) + 1
  }
  return null
}
