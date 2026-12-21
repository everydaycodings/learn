// Which messages can a thief read?
// A chat is a string of senders, such as "AABBAABA". Messages 1 and 2 are Alice's, 3 and 4 Bob's, and so on. A run of one sender is one chain.
// The thief copies the phone of `who` ("A" or "B") after t messages and listens quietly from then on.
// Return the numbers (starting at 1) of the messages after t that the thief can read with the double ratchet, in order.
function exposed(senders: string, t: number, who: string): number[] {
  const chainOf: number[] = []
  for (let i = 0; i < senders.length; i++) chainOf.push(i === 0 ? 1 : chainOf[i - 1] + (senders[i] === senders[i - 1] ? 0 : 1))
  let c: number
  if (t === 0) c = who === "A" ? 1 : 0
  else c = senders[t - 1] === who ? chainOf[t - 1] : chainOf[t - 1] + 1
  const out: number[] = []
  for (let i = t; i < senders.length; i++) if (chainOf[i] >= c - 1 && chainOf[i] <= c + 1) out.push(i + 1)
  return out
}
