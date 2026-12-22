// A receiver does these steps in order and stops at the first failure: "check tag", "decrypt", "check padding".
// Return the steps it ran, then the reply: "ok" when both checks pass, otherwise "invalid message".
function openOrder(tagOk: boolean, paddingOk: boolean): string[] {
  // not finished: which step must come first, and which steps does a bad tag skip?
  return []
}
