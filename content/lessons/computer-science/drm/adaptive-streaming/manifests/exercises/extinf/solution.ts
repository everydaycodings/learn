// Return the length in seconds of one segment, from a line such as #EXTINF:6.000,
function extinfSeconds(line: string): number {
  return Number(line.slice(8).split(",")[0])
}
