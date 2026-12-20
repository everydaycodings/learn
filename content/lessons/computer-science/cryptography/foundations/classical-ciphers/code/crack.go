// Break a Vigenere message by counting letters. The key is not used anywhere: only the ciphertext. For learning only.
package main

import "fmt"

// English letter frequencies, A to Z, in parts per thousand (Lewand, Cryptological Mathematics).
var english = [26]int{82, 15, 28, 43, 127, 22, 20, 61, 70, 2, 8, 40, 24, 67, 75, 19, 2, 60, 63, 91, 28, 10, 24, 2, 20, 1}

const ciphertext = "" +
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
func countLetters(text string) [26]int {
	var counts [26]int
	for i := 0; i < len(text); i++ {
		counts[text[i]-'A']++ // @note One tally per letter, A first.
	}
	return counts
}

func ioc(text string) float64 {
	n := float64(len(text))
	total := 0.0
	for _, c := range countLetters(text) {
		total += float64(c * (c - 1))
	}
	return total / (n * (n - 1)) // @note The chance that two letters picked from the text are the same: English about 0.066, random letters 0.0385.
}

func columns(text string, n int) []string {
	cols := make([]string, n)
	for i := 0; i < len(text); i++ {
		cols[i%n] += string(text[i]) // @note Every n-th letter, starting at place i: the letters that share one key letter.
	}
	return cols
}

// @end

// @step score
func scoreShift(counts [26]int, shift int) int {
	total := 0
	for i := 0; i < 26; i++ {
		total += counts[(i+shift)%26] * english[i] // @note Plain letter i shows up as cipher letter i + shift. A high total means the counts line up with English.
	}
	return total
}

func crackShift(text string) int {
	counts := countLetters(text)
	best := 0
	for s := 1; s < 26; s++ {
		if scoreShift(counts, s) > scoreShift(counts, best) { // @note The shift with the best score. On a tie the lower shift stays.
			best = s
		}
	}
	return best
}

// @end

// @step length
func averageIoc(text string, n int) float64 {
	total := 0.0
	for _, c := range columns(text, n) {
		total += ioc(c) // @note If n is the key length, each column was locked with one letter, so each looks like English.
	}
	return total / float64(n)
}

func guessLength(text string, most int) int {
	scores := make([]float64, most)
	top := 0.0
	for n := 1; n <= most; n++ {
		scores[n-1] = averageIoc(text, n)
		if scores[n-1] > top {
			top = scores[n-1]
		}
	}
	for n := 1; n <= most; n++ {
		if scores[n-1] >= top-0.006 { // @note A multiple of the true length scores high too, so take the shortest that is close to the top.
			return n
		}
	}
	return most
}

// @end

func main() {
	// @step key
	n := guessLength(ciphertext, 12)
	key := ""
	for _, c := range columns(ciphertext, n) {
		key += string(rune('A' + crackShift(c))) // @note Each column is a Caesar cipher. Crack each one.
	}
	plain := make([]byte, len(ciphertext))
	for i := 0; i < len(ciphertext); i++ {
		plain[i] = byte('A' + (int(ciphertext[i])-int(key[i%n])+26)%26)
	}
	fmt.Println("letters    :", len(ciphertext))
	fmt.Printf("length 1   : %.4f\n", averageIoc(ciphertext, 1))
	fmt.Printf("length %d   : %.4f\n", n, averageIoc(ciphertext, n))
	fmt.Println("key length :", n)
	fmt.Println("key        :", key)
	fmt.Println("plain      :", string(plain[:40]))
	// @end
}
