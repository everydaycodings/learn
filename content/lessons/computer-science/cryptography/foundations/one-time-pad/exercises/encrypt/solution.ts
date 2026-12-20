// Lock a message with a pad. Return null if the pad is shorter than the message.
function encrypt(message: number[], key: number[]): number[] | null {
  if (key.length < message.length) return null
  return message.map((m, i) => m ^ key[i])
}
