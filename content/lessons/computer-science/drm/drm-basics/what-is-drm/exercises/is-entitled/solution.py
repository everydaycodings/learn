# Return true if the table lists this key ID for this user. A user missing from the table has paid for nothing.
def is_entitled(user, key_id, table):
    return key_id in table.get(user, [])
