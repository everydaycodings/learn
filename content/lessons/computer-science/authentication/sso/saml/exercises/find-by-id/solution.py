# Return the index of the element with this ID, or -1 when no element has it or more than one does.
def find_by_id(ids, id):
    return ids.index(id) if ids.count(id) == 1 else -1
