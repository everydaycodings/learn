// The message key for message number n
// Given to you: chainStep(ck), which returns [message key, next chain key]. Message numbers start at 0.
function messageKey(ck: number[], n: number): number[] {
  for (let i = 0; i < n; i++) ck = chainStep(ck)[1]
  return chainStep(ck)[0]
}
