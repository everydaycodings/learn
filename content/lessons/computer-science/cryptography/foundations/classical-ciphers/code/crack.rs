// Break a Vigenere message by counting letters. The key is not used anywhere: only the ciphertext. For learning only.

// English letter frequencies, A to Z, in parts per thousand (Lewand, Cryptological Mathematics).
const ENGLISH: [i64; 26] = [82, 15, 28, 43, 127, 22, 20, 61, 70, 2, 8, 40, 24, 67, 75, 19, 2, 60, 63, 91, 28, 10, 24, 2, 20, 1];
const CIPHERTEXT: [&str; 11] = [
    "KPZPZXPOLFLAZOVVXZVTCQHFVUBCIJKIDVJVIXLVMMIMEXINLZJNVXYVZCEUUWIISVNJV",
    "VYQHEEUTDXKYMBVVRBGEDGRPWKRAOLVCINXFWBCIURGGMXYBGIWKBCINRBZVYVLDHEFBO",
    "LZESJJZKINEULBTMKNINQFIMGMBVNZIUZVBEEFTYJIZMIHNYWGMMVLVPFEMVXKYMOSGFN",
    "OLVYWPWVJPDTJGINWVUQIXYVLVVBRVYRVMMMOEVECMJEIHISLBZZVIGXEGKIDRFEBCEKT",
    "WVWKTWPPUWQIHKYMCEISWPVSPBCICZOCXYVSZTKFVRMEKMMRZXPOWKYMRMEUKVQVZVAVF",
    "DBCIEFZOLRELNLFFSOLVNQIHFNAVRUYMNEKNQOLRTCKSWKMVEEUIWSFBIIHCZAOIEVLOS",
    "KYMNIRNPZRKYMASXIWGPVUQILVIIIKKYMWICCJTLRELJRTVMQIIPUDRLKMASIRAGSEXIN",
    "MKKWJOKYMHSIEQIKKFIMVZMMISSFLTXYRVFIUYQHEEUPZHZUVJXVOXZGKZBOLVNWMONRA",
    "NMDGTZEEUBCIIVEVVUNINOEFEDRXKPVXJFUZAYVZZSLKBCIIVIWSRKNPPCFNOMIVLKIFG",
    "TZARJBPVEZVBXFNIMHYFUZFVTIPWVFNVWDRTGCVCTJACZOCXZEIRMEUWRESFDZXYVZJGB",
    "J",
];

// @step counts
fn count_letters(text: &[u8]) -> [i64; 26] {
    let mut counts = [0; 26];
    for &ch in text {
        counts[(ch - b'A') as usize] += 1; // @note One tally per letter, A first.
    }
    counts
}

fn ioc(text: &[u8]) -> f64 {
    let n = text.len() as f64;
    let total: i64 = count_letters(text).iter().map(|c| c * (c - 1)).sum();
    total as f64 / (n * (n - 1.0)) // @note The chance that two letters picked from the text are the same: English about 0.066, random letters 0.0385.
}

fn columns(text: &[u8], n: usize) -> Vec<Vec<u8>> {
    (0..n).map(|i| text.iter().skip(i).step_by(n).copied().collect()).collect() // @note Every n-th letter, starting at place i: the letters that share one key letter.
}
// @end

// @step score
fn score_shift(counts: &[i64; 26], shift: usize) -> i64 {
    (0..26).map(|i| counts[(i + shift) % 26] * ENGLISH[i]).sum() // @note Plain letter i shows up as cipher letter i + shift. A high total means the counts line up with English.
}

fn crack_shift(text: &[u8]) -> usize {
    let counts = count_letters(text);
    let mut best = 0;
    for s in 1..26 {
        if score_shift(&counts, s) > score_shift(&counts, best) { // @note The shift with the best score. On a tie the lower shift stays.
            best = s;
        }
    }
    best
}
// @end

// @step length
fn average_ioc(text: &[u8], n: usize) -> f64 {
    columns(text, n).iter().map(|c| ioc(c)).sum::<f64>() / n as f64 // @note If n is the key length, each column was locked with one letter, so each looks like English.
}

fn guess_length(text: &[u8], most: usize) -> usize {
    let scores: Vec<f64> = (1..=most).map(|n| average_ioc(text, n)).collect();
    let top = scores.iter().cloned().fold(0.0, f64::max);
    scores.iter().position(|&s| s >= top - 0.006).unwrap() + 1 // @note A multiple of the true length scores high too, so take the shortest that is close to the top.
}
// @end

fn main() {
    // @step key
    let text = CIPHERTEXT.concat().into_bytes();
    let n = guess_length(&text, 12);
    let key: Vec<u8> = columns(&text, n).iter().map(|c| b'A' + crack_shift(c) as u8).collect(); // @note Each column is a Caesar cipher. Crack each one.
    let plain: String = text.iter().enumerate().map(|(i, &ch)| (b'A' + (ch + 26 - key[i % n]) % 26) as char).collect();
    println!("letters    : {}", text.len());
    println!("length 1   : {:.4}", average_ioc(&text, 1));
    println!("length {}   : {:.4}", n, average_ioc(&text, n));
    println!("key length : {}", n);
    println!("key        : {}", String::from_utf8(key).unwrap());
    println!("plain      : {}", &plain[..40]);
    // @end
}
