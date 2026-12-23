// Credential stuffing: list, in order, the addresses whose failed sign-ins hit at least `limit` different accounts.
function stuffingIps(failures: [string, string][], limit: number): string[] {
  const tries = new Map<string, number>()
  for (const [ip] of failures) tries.set(ip, (tries.get(ip) ?? 0) + 1) // not finished: count accounts, not tries
  return [...tries].filter(([, n]) => n >= limit).map(([ip]) => ip).sort()
}
