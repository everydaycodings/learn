// Break a Vigenere message by counting letters. The key is not used anywhere: only the ciphertext. For learning only.

// English letter frequencies, A to Z, in parts per thousand (Lewand, Cryptological Mathematics).
const ENGLISH = [82, 15, 28, 43, 127, 22, 20, 61, 70, 2, 8, 40, 24, 67, 75, 19, 2, 60, 63, 91, 28, 10, 24, 2, 20, 1]
const CIPHERTEXT =
  "KPZPZXPOLFLAZOVVXZVTCQHFVUBCIJKIDVJVIXLVMMIMEXINLZJNVXYVZCEUUWIISVNJV" +
  "VYQHEEUTDXKYMBVVRBGEDGRPWKRAOLVCINXFWBCIURGGMXYBGIWKBCINRBZVYVLDHEFBO" +
  "LZESJJZKINEULBTMKNINQFIMGMBVNZIUZVBEEFTYJIZMIHNYWGMMVLVPFEMVXKYMOSGFN" +
  "OLVYWPWVJPDTJGINWVUQIXYVLVVBRVYRVMMMOEVECMJEIHISLBZZVIGXEGKIDRFEBCEKT" +
  "WVWKTWPPUWQIHKYMCEISWPVSPBCICZOCXYVSZTKFVRMEKMMRZXPOWKYMRMEUKVQVZVAVF" +
  "DBCIEFZOLRELNLFFSOLVNQIHFNAVRUYMNEKNQOLRTCKSWKMVEEUIWSFBIIHCZAOIEVLOS" +
  "KYMNIRNPZRKYMASXIWGPVUQILVIIIKKYMWICCJTLRELJRTVMQIIPUDRLKMASIRAGSEXIN" +
  "MKKWJOKYMHSIEQIKKFIMVZMMISSFLTXYRVFIUYQHEEUPZHZUVJXVOXZGKZBOLVNWMONRA" +
  "NMDGTZEEUBCIIVEVVUNINOEFEDRXKPVXJFUZAYVZZSLKBCIIVIWSRKNPPCFNOMIVLKIFG" +
  "TZARJBPVEZVBXFNIMHYFUZFVTIPWVFNVWDRTGCVCTJACZOCXZEIRMEUWRESFDZXYVZJGB" +
  "J"

// @step counts
function countLetters(text: string): number[] {
  const counts = new Array(26).fill(0)
  for (const ch of text) counts[ch.charCodeAt(0) - 65]++ // @note One tally per letter, A first.
  return counts
}

function ioc(text: string): number {
  const n = text.length
  return countLetters(text).reduce((a, c) => a + c * (c - 1), 0) / (n * (n - 1)) // @note The chance that two letters picked from the text are the same: English about 0.066, random letters 0.0385.
}

function columns(text: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => Array.from(text).filter((_, j) => j % n === i).join("")) // @note Every n-th letter, starting at place i: the letters that share one key letter.
}
// @end

// @step score
function scoreShift(counts: number[], shift: number): number {
  return ENGLISH.reduce((a, p, i) => a + counts[(i + shift) % 26] * p, 0) // @note Plain letter i shows up as cipher letter i + shift. A high total means the counts line up with English.
}

function crackShift(text: string): number {
  const counts = countLetters(text)
  let best = 0
  for (let s = 1; s < 26; s++) if (scoreShift(counts, s) > scoreShift(counts, best)) best = s // @note The shift with the best score. On a tie the lower shift stays.
  return best
}
// @end

// @step length
function averageIoc(text: string, n: number): number {
  return columns(text, n).reduce((a, c) => a + ioc(c), 0) / n // @note If n is the key length, each column was locked with one letter, so each looks like English.
}

function guessLength(text: string, most = 12): number {
  const scores = Array.from({ length: most }, (_, i) => averageIoc(text, i + 1))
  const top = Math.max(...scores)
  return scores.findIndex((s) => s >= top - 0.006) + 1 // @note A multiple of the true length scores high too, so take the shortest that is close to the top.
}
// @end

// @step key
const n = guessLength(CIPHERTEXT)
const key = columns(CIPHERTEXT, n).map((c) => String.fromCharCode(65 + crackShift(c))).join("") // @note Each column is a Caesar cipher. Crack each one.
const plain = Array.from(CIPHERTEXT, (ch, i) => String.fromCharCode(65 + (((ch.charCodeAt(0) - key.charCodeAt(i % n)) % 26) + 26) % 26)).join("")
console.log("letters    :", CIPHERTEXT.length)
console.log("length 1   :", averageIoc(CIPHERTEXT, 1).toFixed(4))
console.log(`length ${n}   :`, averageIoc(CIPHERTEXT, n).toFixed(4))
console.log("key length :", n)
console.log("key        :", key)
console.log("plain      :", plain.slice(0, 40))
// @end
