// Alice taps approve on a prompt. `number` is the number the login screen shows, `typed` is what she typed on the phone (null if she typed nothing),
// `matching` says whether number matching is on, and `age` is how many seconds the prompt has been waiting.
// Answer "expired" after more than 60 seconds, "wrong-number" if matching is on and she did not type the number, else "approved".
function answerPrompt(number: number, typed: number | null, matching: boolean, age: number): string {
  if (age > 60) return "expired"
  if (matching && typed !== number) return "wrong-number"
  return "approved"
}
