# True when the record should be replaced at the next successful login: it is not a scrypt record, or its cost (the ln= number) is below want_ln.
# Records look like $scrypt$ln=12,r=8,p=1$<salt hex>$<hash hex>.
def needs_rehash(record, want_ln):
    parts = record.split("$")
    return False  # replace this
