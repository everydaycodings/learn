// Redeem a cookie. Give back [why, user, new cookie, hash now stored]. On "ok" the cookie is rotated: same selector, the fresh validator, and the table gets its hash.
// Anything else gives [why, null, null, null]: the row is gone or never existed. decide is given above, and fresh is the new validator to use.
function redeem(rows: Record<string, [string, string, number]>, cookie: string, now: number, fresh: string): [string, string | null, string | null, string | null] {
  const why = decide(rows, cookie, now)
  if (why !== "ok") return [why, null, null, null]
  const selector = cookie.split(":")[0]
  return ["ok", rows[selector][0], cookie, rows[selector][1]] // not finished: rotate. The new cookie holds the fresh validator, and the table stores its hash
}
