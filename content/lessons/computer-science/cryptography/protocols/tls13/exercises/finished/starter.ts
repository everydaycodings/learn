// The verify_data of a Finished message: HMAC, keyed with a finished key made from the traffic secret, over the transcript hash. Given to you: hmacSha256 and expandLabel.
function finishedVerify(trafficSecret: number[], transcriptHash: number[]): number[] {
  // not finished: which key signs the hash?
  return hmacSha256(trafficSecret, transcriptHash)
}
