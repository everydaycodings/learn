# rows is a list of [user, hash]. Return the groups of two or more users whose hashes are equal,
# each group a list of names, in the order the hashes first appear.
def shared_hashes(rows):
    by_hash = {}
    for name, hash in rows:
        by_hash.setdefault(hash, []).append(name)
    return [names for names in by_hash.values() if len(names) > 1]
