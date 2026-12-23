// A code allows 5 wrong guesses. tries is how many wrong guesses were made before this one, and right says whether this guess is correct.
// Answer "locked" if tries is already 5 or more (even for the right code), "ok" if right, "wrong, locked" on the fifth wrong guess, else "wrong, N left".
function codeVerdict(tries: number, right: boolean): string {
  if (tries >= 5) return "locked"
  if (right) return "ok"
  return tries + 1 >= 5 ? "wrong, locked" : `wrong, ${5 - tries - 1} left`
}
