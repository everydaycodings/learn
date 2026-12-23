// Given to you: guidSwap, from the first exercise.
function guidSwap(kid: string): string {
  const bytes = kid.match(/../g)!
  const group = (from: number, to: number) => bytes.slice(from, to).reverse()
  return [...group(0, 4), ...group(4, 6), ...group(6, 8), ...bytes.slice(8)].join("")
}
