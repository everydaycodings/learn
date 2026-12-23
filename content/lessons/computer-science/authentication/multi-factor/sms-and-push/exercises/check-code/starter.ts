// Check the code alice typed against her stored record. Return { result, triesLeft, used }, the record's new state.
// Refuse in this order: empty (after trimming spaces), used, expired (now >= expires), too-many-tries. Then compare hashes: a match is "accepted" and marks the record used; a miss is "wrong" and costs one try.
// Given to you: hashCode(user, code), the stored form of a code.
function checkCode(rec: { hash: string; expires: number; triesLeft: number; used: boolean }, user: string, typed: string, now: number) {
  const code = typed.trim()
  if (code === "") return { result: "empty", triesLeft: rec.triesLeft, used: rec.used }
  // not finished: used, expired, too-many-tries, then the comparison
  return { result: "wrong", triesLeft: rec.triesLeft, used: rec.used }
}
