// A code allows 5 wrong guesses. tries is how many wrong guesses were made before this one, and right says whether this guess is correct.
// Answer "locked" if tries is already 5 or more (even for the right code), "ok" if right, "wrong, locked" on the fifth wrong guess, else "wrong, N left".
function codeVerdict(tries: number, right: boolean): string {
  return right ? "ok" : "wrong" // not finished: the lock comes first, and a wrong guess counts toward the 5
}
