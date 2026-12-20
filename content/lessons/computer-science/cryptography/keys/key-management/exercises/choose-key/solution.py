def choose_key(ring, use, id):
    if use == "write":
        return ring["primary"] if ring["primary"] in ring["ids"] else -1
    return id if id in ring["ids"] else -1
