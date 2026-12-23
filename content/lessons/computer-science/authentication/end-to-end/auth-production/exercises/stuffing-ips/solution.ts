// Credential stuffing: list, in order, the addresses whose failed sign-ins hit at least `limit` different accounts.
function stuffingIps(failures: [string, string][], limit: number): string[] {
  const accounts = new Map<string, Set<string>>()
  for (const [ip, account] of failures) accounts.set(ip, (accounts.get(ip) ?? new Set()).add(account))
  return [...accounts].filter(([, a]) => a.size >= limit).map(([ip]) => ip).sort()
}
