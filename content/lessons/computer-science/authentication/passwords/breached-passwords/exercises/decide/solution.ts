// What to do with a breach count at "signup" or "login". A count of null means the check could not be made.
function decide(event: string, count: number | null): string {
  if (count === null) return event === "signup" ? "accept, check again later" : "sign in"
  if (count > 0) return event === "signup" ? "refuse: choose another" : "sign in, then ask for a new password"
  return event === "signup" ? "accept" : "sign in"
}
