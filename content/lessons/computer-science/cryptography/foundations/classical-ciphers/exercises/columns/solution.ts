// Write the letters A to Z of text in rows of n, then return the n columns, each as a string.
function columns(text: string, n: number): string[] {
  const cols: string[] = new Array(n).fill("")
  let i = 0
  for (const ch of text) {
    if (ch >= "A" && ch <= "Z") cols[i++ % n] += ch
  }
  return cols
}
