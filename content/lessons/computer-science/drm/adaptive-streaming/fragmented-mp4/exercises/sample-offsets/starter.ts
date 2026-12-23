// Return where each sample starts in the file: the first at moof_start + data_offset, each next right after the one before.
function sampleOffsets(moofStart: number, dataOffset: number, sizes: number[]): number[] {
  const starts: number[] = []
  let pos = 0 // not finished: where does the first sample start?
  for (const size of sizes) {
    starts.push(pos)
    // not finished: where does the next one start?
  }
  return starts
}
