// Break a Vigenere message by counting letters. The key is not used anywhere: only the ciphertext. For learning only.
#include <stdio.h>
#include <string.h>

// English letter frequencies, A to Z, in parts per thousand (Lewand, Cryptological Mathematics).
static const int ENGLISH[26] = {82, 15, 28, 43, 127, 22, 20, 61, 70, 2, 8, 40, 24, 67, 75, 19, 2, 60, 63, 91, 28, 10, 24, 2, 20, 1};
static const char *CIPHERTEXT =
    "KPZPZXPOLFLAZOVVXZVTCQHFVUBCIJKIDVJVIXLVMMIMEXINLZJNVXYVZCEUUWIISVNJV"
    "VYQHEEUTDXKYMBVVRBGEDGRPWKRAOLVCINXFWBCIURGGMXYBGIWKBCINRBZVYVLDHEFBO"
    "LZESJJZKINEULBTMKNINQFIMGMBVNZIUZVBEEFTYJIZMIHNYWGMMVLVPFEMVXKYMOSGFN"
    "OLVYWPWVJPDTJGINWVUQIXYVLVVBRVYRVMMMOEVECMJEIHISLBZZVIGXEGKIDRFEBCEKT"
    "WVWKTWPPUWQIHKYMCEISWPVSPBCICZOCXYVSZTKFVRMEKMMRZXPOWKYMRMEUKVQVZVAVF"
    "DBCIEFZOLRELNLFFSOLVNQIHFNAVRUYMNEKNQOLRTCKSWKMVEEUIWSFBIIHCZAOIEVLOS"
    "KYMNIRNPZRKYMASXIWGPVUQILVIIIKKYMWICCJTLRELJRTVMQIIPUDRLKMASIRAGSEXIN"
    "MKKWJOKYMHSIEQIKKFIMVZMMISSFLTXYRVFIUYQHEEUPZHZUVJXVOXZGKZBOLVNWMONRA"
    "NMDGTZEEUBCIIVEVVUNINOEFEDRXKPVXJFUZAYVZZSLKBCIIVIWSRKNPPCFNOMIVLKIFG"
    "TZARJBPVEZVBXFNIMHYFUZFVTIPWVFNVWDRTGCVCTJACZOCXZEIRMEUWRESFDZXYVZJGB"
    "J";

// @step counts
void count_letters(const char *text, int len, int counts[26]) {
    memset(counts, 0, 26 * sizeof(int));
    for (int i = 0; i < len; i++) counts[text[i] - 'A']++; // @note One tally per letter, A first.
}

double ioc(const char *text, int len) {
    int counts[26];
    count_letters(text, len, counts);
    double total = 0;
    for (int i = 0; i < 26; i++) total += counts[i] * (counts[i] - 1);
    return total / ((double)len * (len - 1)); // @note The chance that two letters picked from the text are the same: English about 0.066, random letters 0.0385.
}

int column(const char *text, int len, int n, int i, char *out) {
    int m = 0;
    for (int j = i; j < len; j += n) out[m++] = text[j]; // @note Every n-th letter, starting at place i: the letters that share one key letter.
    out[m] = 0;
    return m;
}
// @end

// @step score
int score_shift(const int counts[26], int shift) {
    int total = 0;
    for (int i = 0; i < 26; i++) total += counts[(i + shift) % 26] * ENGLISH[i]; // @note Plain letter i shows up as cipher letter i + shift. A high total means the counts line up with English.
    return total;
}

int crack_shift(const char *text, int len) {
    int counts[26], best = 0;
    count_letters(text, len, counts);
    for (int s = 1; s < 26; s++)
        if (score_shift(counts, s) > score_shift(counts, best)) best = s; // @note The shift with the best score. On a tie the lower shift stays.
    return best;
}
// @end

// @step length
double average_ioc(const char *text, int len, int n) {
    char col[800];
    double total = 0;
    for (int i = 0; i < n; i++) total += ioc(col, column(text, len, n, i, col)); // @note If n is the key length, each column was locked with one letter, so each looks like English.
    return total / n;
}

int guess_length(const char *text, int len, int most) {
    double scores[32], top = 0;
    for (int n = 1; n <= most; n++) {
        scores[n - 1] = average_ioc(text, len, n);
        if (scores[n - 1] > top) top = scores[n - 1];
    }
    for (int n = 1; n <= most; n++)
        if (scores[n - 1] >= top - 0.006) return n; // @note A multiple of the true length scores high too, so take the shortest that is close to the top.
    return most;
}
// @end

int main(void) {
    // @step key
    int len = (int)strlen(CIPHERTEXT);
    int n = guess_length(CIPHERTEXT, len, 12);
    char key[16], col[800], plain[64];
    for (int i = 0; i < n; i++) {
        int m = column(CIPHERTEXT, len, n, i, col);
        key[i] = (char)('A' + crack_shift(col, m)); // @note Each column is a Caesar cipher. Crack each one.
    }
    key[n] = 0;
    for (int i = 0; i < 40; i++) plain[i] = (char)('A' + (CIPHERTEXT[i] - key[i % n] + 26) % 26);
    plain[40] = 0;
    printf("letters    : %d\n", len);
    printf("length 1   : %.4f\n", average_ioc(CIPHERTEXT, len, 1));
    printf("length %d   : %.4f\n", n, average_ioc(CIPHERTEXT, len, n));
    printf("key length : %d\n", n);
    printf("key        : %s\n", key);
    printf("plain      : %s\n", plain);
    // @end
    return 0;
}
