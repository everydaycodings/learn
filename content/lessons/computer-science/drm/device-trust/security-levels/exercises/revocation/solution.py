# Return "model" if the model is revoked, "device" if only this device is, and "none" if neither.
def revocation(model, dev_id):
    if model in REVOKED_MODELS:
        return "model"
    if dev_id in REVOKED_DEVICES:
        return "device"
    return "none"
