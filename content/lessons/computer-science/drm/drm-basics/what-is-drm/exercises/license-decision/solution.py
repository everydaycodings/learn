# Return "ok" when the user has paid for the key ID and the device is known. Otherwise return "not entitled" or "unknown device", checking payment first.
def decide(user, device, key_id, table, devices):
    if key_id not in table.get(user, []):
        return "not entitled"
    if device not in devices:
        return "unknown device"
    return "ok"
