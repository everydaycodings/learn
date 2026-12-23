// Return the index of the highest rung whose bandwidth is at most throughput times margin, or 0 if none fits.
function pickRung(ladder: number[], throughput: number, margin: number): number {
  let best = 0
  ladder.forEach((bandwidth, rung) => {
    if (bandwidth <= throughput * margin) best = rung
  })
  return best
}
