// The server's decision after the signatures check out: refuse revoked or unknown values, else list the tracks.
function grant(model: string, id: string, level: string, hdcp: number): string {
  return "refused: model revoked" // not finished: all four refusals, then the tracks
}
