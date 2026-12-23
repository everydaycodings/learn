// Return "A" when the frame bit for segment s is 0 and "B" when it is 1. Segment s carries frame bit s mod the frame length.
function variantFor(frame: number[], s: number): string {
  return frame[s % frame.length] ? "B" : "A"
}
