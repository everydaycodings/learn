// Turn the reason a message failed into the one reply the network may see: "ok" stays "ok", anything else becomes "invalid message".
function publicReply(reason: string): string {
  // not finished: what must the sender never learn about which check failed?
  return reason
}
