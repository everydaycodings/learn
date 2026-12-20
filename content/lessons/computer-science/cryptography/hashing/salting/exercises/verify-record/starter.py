# True when password matches the record "$s256$<salt hex>$<hash hex>".
# from_hex and salted_hash are given above.
def verify_record(record, password):
    _, name, salt_hex, hash = record.split("$")
    return False  # replace this
