// Mix one column of 4 bytes. Each result byte is 2·a + 3·b + c + d with the pattern
// moved one place for each row. Doubling is xtime, tripling is xtime(a) ^ a, adding is ^.
function mixColumn(col: number[]): number[] {
  const [a0, a1, a2, a3] = col
  // Row 0 is done. Write rows 1, 2 and 3 the same way.
  return [xtime(a0) ^ xtime(a1) ^ a1 ^ a2 ^ a3, 0, 0, 0]
}
