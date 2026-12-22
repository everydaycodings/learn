# Run a list of operations on a session store and return one result per operation.
# ["create", user, now] gives the new id. ["lookup", id, now] gives the user or None. ["rotate", id, now] gives the new id or None.
# ["login", old_id, user, now] destroys old_id and gives a new id. ["destroy", id] gives "done". Ids come from demo_id(1), demo_id(2), ... in the order they are made.
def run_ops(ops):
    rows = {}  # id -> [user, created, seen]
    n = 0

    def look(id, now):
        row = rows.get(id) if well_formed(id) else None
        if row is None:
            return None
        if now - row[2] >= IDLE or now - row[1] >= ABSOLUTE:
            del rows[id]
            return None
        row[2] = now
        return row[0]

    out = []
    for op in ops:
        if op[0] == "create":
            n += 1
            id = demo_id(n)
            rows[id] = [op[1], op[2], op[2]]
            out.append(id)
        elif op[0] == "lookup":
            out.append(look(op[1], op[2]))
        elif op[0] in ("rotate", "login"):
            out.append(None)  # not finished: rotate (same user, same created time) and login (destroy the old id, make a new one)
        else:
            rows.pop(op[1], None)
            out.append("done")
    return out
