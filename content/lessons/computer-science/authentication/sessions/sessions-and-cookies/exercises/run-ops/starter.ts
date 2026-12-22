// Run a list of operations on a session store and return one result per operation.
// ["create", user, now] gives the new id. ["lookup", id, now] gives the user or null. ["rotate", id, now] gives the new id or null.
// ["login", oldId, user, now] destroys oldId and gives a new id. ["destroy", id] gives "done". Ids come from demoId(1), demoId(2), ... in the order they are made.
function runOps(ops: (string | number)[][]): (string | null)[] {
  const rows = new Map<string, [string, number, number]>() // id -> [user, created, seen]
  let n = 0
  const look = (id: string, now: number): string | null => {
    const row = wellFormed(id) ? rows.get(id) : undefined
    if (!row) return null
    if (now - row[2] >= IDLE || now - row[1] >= ABSOLUTE) { rows.delete(id); return null }
    row[2] = now
    return row[0]
  }
  const out: (string | null)[] = []
  for (const op of ops) {
    if (op[0] === "create") {
      const id = demoId(++n)
      rows.set(id, [op[1] as string, op[2] as number, op[2] as number])
      out.push(id)
    } else if (op[0] === "lookup") {
      out.push(look(op[1] as string, op[2] as number))
    } else if (op[0] === "rotate" || op[0] === "login") {
      out.push(null) // not finished: rotate (same user, same created time) and login (destroy the old id, make a new one)
    } else {
      rows.delete(op[1] as string)
      out.push("done")
    }
  }
  return out
}
