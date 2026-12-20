// How many times the service says this password appears: the number after your hash suffix, or 0.
// response is the text the range service sends back for the first 5 characters of your hash.
function breachCount(password: string, response: string): number {
  const suffix = sha1Hex(password).slice(5)
  for (const line of response.split("\n")) {
    const [name, count] = line.trim().split(":")
    if (name === suffix) return Number(count)
  }
  return 0
}
