# Return "ok" when the user has paid for the key ID and the device is known. Otherwise return "not entitled" or "unknown device", checking payment first.
def decide(user, device, key_id, table, devices):
    return "ok"  # not finished: refuse an unpaid user first, then an unknown device
