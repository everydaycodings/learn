# Return the index of the element with this ID, or -1 when no element has it or more than one does.
def find_by_id(ids, id):
    return ids.index(id) if id in ids else -1  # not finished: what if the ID appears twice?
