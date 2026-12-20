def can_retire(ring, id, used):
    return id in ring["ids"] and id != ring["primary"] and id not in used
