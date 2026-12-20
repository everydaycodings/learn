// nums are locked letters. Return the word, in capital letters.
function decryptWord(nums: number[], n: number, d: number): string {
  return nums.map((c) => String.fromCharCode(modPow(c, d, n) + 64)).join("")
}
