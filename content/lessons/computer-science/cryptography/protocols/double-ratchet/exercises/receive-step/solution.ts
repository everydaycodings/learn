// Receive one message
// Given to you: takeKey(ck, nr, n, skipped, maxSkip) from the last exercise, and openMessage(mk, n, ct), which returns the text or null when the check fails.
// state is [chain key, nr, skipped]. Return [text, new state], or [null, state] with the state exactly as it was when the message is refused.
type Stored = [number, number[]]
type State = [number[], number, Stored[]]
function receive(state: State, n: number, ct: number[], maxSkip: number): [number[] | null, State] {
  const got = takeKey(state[0], state[1], n, state[2], maxSkip)
  if (!got) return [null, state]
  const plain = openMessage(got[0], n, ct)
  if (!plain) return [null, state]
  return [plain, [got[1], got[2], got[3]]]
}
