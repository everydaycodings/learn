// Given the public point q = k·G, find k by adding G one hop at a time. add(p, q) is given.
function findKey(q: number[]): number {
  const g = [5, 1]
  let current: number[] | null = g
  let k = 1
  while (true) {
    if (current && current[0] === q[0] && current[1] === q[1]) return k
    current = add(current, g)
    k++
  }
}
