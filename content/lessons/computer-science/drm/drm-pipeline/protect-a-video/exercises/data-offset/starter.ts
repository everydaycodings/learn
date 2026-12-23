// The clear segment's moof is clear_moof bytes. Protection adds saiz, saio and senc to it for n samples (added_bytes is given). Return the data offset trun must hold: from the start of the moof to the first sample byte, after the 8-byte mdat header.
function dataOffset(clearMoof: number, n: number): number {
  return clearMoof // not finished: the moof grew, and the data starts after the mdat header
}
