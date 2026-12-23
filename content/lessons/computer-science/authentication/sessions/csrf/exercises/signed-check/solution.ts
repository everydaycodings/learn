// A token is "random.tag". Accept a request only when the cookie and the submitted field are the same text AND the tag is the one the server computed.
function signedCheck(cookie: string, submitted: string, expectedTag: string): boolean {
  if (cookie === "" || !sameText(cookie, submitted)) return false
  const pieces = submitted.split(".")
  return pieces.length === 2 && sameText(pieces[1], expectedTag)
}
