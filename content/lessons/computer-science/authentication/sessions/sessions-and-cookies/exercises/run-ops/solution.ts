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
    } else if (op[0] === "rotate") {
      const user = look(op[1] as string, op[2] as number)
      if (user === null) { out.push(null); continue }
      const created = rows.get(op[1] as string)![1]
      rows.delete(op[1] as string)
      const id = demoId(++n)
      rows.set(id, [user, created, op[2] as number])
      out.push(id)
    } else if (op[0] === "login") {
      rows.delete(op[1] as string)
      const id = demoId(++n)
      rows.set(id, [op[2] as string, op[3] as number, op[3] as number])
      out.push(id)
    } else {
      rows.delete(op[1] as string)
      out.push("done")
    }
  }
  return out
}
