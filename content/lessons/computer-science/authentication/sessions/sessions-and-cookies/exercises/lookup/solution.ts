// Return the user behind an id, or null when the id is no session: wrong shape, unknown, idle for idle seconds or more, or older than absolute seconds.
function lookup(rows: Record<string, [string, number, number]>, id: string, now: number, idle: number, absolute: number): string | null {
  if (!wellFormed(id)) return null
  const row = rows[id]
  if (!row) return null
  const [user, created, seen] = row
  if (now - seen >= idle || now - created >= absolute) return null
  return user
}
