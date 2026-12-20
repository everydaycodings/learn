// How many times the service says this password appears: the number after your hash suffix, or 0.
// response is the text the range service sends back for the first 5 characters of your hash.
function breachCount(password: string, response: string): number {
  const hash = sha1Hex(password)
  return 0 // replace this
}
