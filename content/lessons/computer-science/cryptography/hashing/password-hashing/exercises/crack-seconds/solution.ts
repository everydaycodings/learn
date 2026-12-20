// Average seconds to find a random password: alphabet is how many different characters, length how many are chosen, rate the guesses per second.
function crackSeconds(alphabet: number, length: number, rate: number): number {
  return alphabet ** length / 2 / rate
}
