// A device lists what it supports as an object: a system name such as "widevine" with the list of schemes it decrypts on that system. A plan lists the schemes its segments are encrypted with and the systems it signals.
// Return true when at least one signalled system is one the device has, and the device decrypts at least one of the plan's schemes on that system.
function canPlay(device: Record<string, string[]>, schemes: string[], systems: string[]): boolean {
  return systems.some((s) => s in device) // not finished: having the system is not enough. What else must the device be able to do?
}
