// Check the code alice typed against her stored record. Return { result, triesLeft, used }, the record's new state.
// Refuse in this order: empty (after trimming spaces), used, expired (now >= expires), too-many-tries. Then compare hashes: a match is "accepted" and marks the record used; a miss is "wrong" and costs one try.
// Given to you: hashCode(user, code), the stored form of a code.
function checkCode(rec: { hash: string; expires: number; triesLeft: number; used: boolean }, user: string, typed: string, now: number) {
  const code = typed.trim()
  if (code === "") return { result: "empty", triesLeft: rec.triesLeft, used: rec.used }
  if (rec.used) return { result: "used", triesLeft: rec.triesLeft, used: true }
  if (now >= rec.expires) return { result: "expired", triesLeft: rec.triesLeft, used: false }
  if (rec.triesLeft <= 0) return { result: "too-many-tries", triesLeft: 0, used: false }
  if (hashCode(user, code) === rec.hash) return { result: "accepted", triesLeft: rec.triesLeft, used: true }
  return { result: "wrong", triesLeft: rec.triesLeft - 1, used: false }
}
