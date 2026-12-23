// Count the equally likely inputs 0 to values - 1 that end on `code` after taking % mod.
function chances(values: number, mod: number, code: number): number {
  return Math.floor(values / mod) // not finished: the first (values % mod) codes get one more input
}
