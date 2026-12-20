function xorMessages(message: number[], key: number[]): number[] {
  return message.map((m, i) => m ^ key[i])
}
