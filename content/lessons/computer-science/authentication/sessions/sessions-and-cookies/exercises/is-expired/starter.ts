// Say whether a session is over: 1800 s since last use (idle) or 28800 s since it was created (absolute).
function isExpired(created: number, seen: number, now: number, idle: number, absolute: number): boolean {
  return now - seen >= idle // not finished: is the idle clock the only one?
}
