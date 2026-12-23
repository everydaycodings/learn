// Return "model" if the model is revoked, "device" if only this device is, and "none" if neither.
function revocation(model: string, id: string): string {
  if (REVOKED_MODELS.includes(model)) return "model"
  if (REVOKED_DEVICES.includes(id)) return "device"
  return "none"
}
