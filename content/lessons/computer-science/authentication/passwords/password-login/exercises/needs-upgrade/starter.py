# True when a stored record "$pbkdf2-sha256$i=<cost>$<salt>$<hash>" should be made again: another algorithm, or a cost below the current one.
def needs_upgrade(record, current):
    _, algo, cost, _, _ = record.split("$")
    return False  # not finished: the cost is the number after "i=" in the third piece
