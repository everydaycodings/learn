// Given the seconds at which mails were sent to one address and the current second, may another be sent? At most 3 in the last 3600 seconds (a mail sent exactly 3600 seconds ago no longer counts).
function canSend(times: number[], now: number): boolean {
  return true // not finished: count only the mails of the last hour, and allow another only if fewer than 3
}
