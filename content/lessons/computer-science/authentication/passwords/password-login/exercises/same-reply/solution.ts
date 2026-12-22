// What the page says after a sign-in attempt, given whether the name exists and whether the password was right.
function reply(userExists: boolean, passwordRight: boolean): string {
  return userExists && passwordRight ? "welcome" : "wrong user or password"
}
