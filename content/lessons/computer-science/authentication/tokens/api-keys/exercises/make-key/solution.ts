// Make a key: exa, the environment, the id and the secret joined by underscores, then an underscore and the checksum of everything before it.
// Given to you: checksum(text), which returns the checksum as 8 hex characters.
function makeKey(env: string, id: string, secret: string): string {
  const body = `exa_${env}_${id}_${secret}`
  return `${body}_${checksum(body)}`
}
