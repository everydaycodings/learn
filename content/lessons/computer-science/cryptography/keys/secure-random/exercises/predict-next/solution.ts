// You saw the toy generator give `last`. Return the next `count` numbers it will give: [next, then the one after, ...].
function predictNext(last: number, count: number): number[] {
  const out: number[] = []
  let x = last
  for (let i = 0; i < count; i++) {
    x = (21 * x + 7) % 100
    out.push(x)
  }
  return out
}
