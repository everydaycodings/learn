// A receiver does these steps in order and stops at the first failure: "check tag", "decrypt", "check padding".
// Return the steps it ran, then the reply: "ok" when both checks pass, otherwise "invalid message".
function openOrder(tagOk: boolean, paddingOk: boolean): string[] {
  if (!tagOk) return ["check tag", "invalid message"]
  if (!paddingOk) return ["check tag", "decrypt", "check padding", "invalid message"]
  return ["check tag", "decrypt", "check padding", "ok"]
}
