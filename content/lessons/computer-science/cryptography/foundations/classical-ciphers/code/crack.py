# Break a Vigenere message by counting letters. The key is not used anywhere: only the ciphertext. For learning only.

# English letter frequencies, A to Z, in parts per thousand (Lewand, Cryptological Mathematics).
ENGLISH = [82, 15, 28, 43, 127, 22, 20, 61, 70, 2, 8, 40, 24, 67, 75, 19, 2, 60, 63, 91, 28, 10, 24, 2, 20, 1]
CIPHERTEXT = (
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
    "J"
)

# @step counts
def count_letters(text):
    counts = [0] * 26
    for ch in text:
        counts[ord(ch) - 65] += 1  # @note One tally per letter, A first.
    return counts

def ioc(text):
    n = len(text)
    return sum(c * (c - 1) for c in count_letters(text)) / (n * (n - 1))  # @note The chance that two letters picked from the text are the same: English about 0.066, random letters 0.0385.

def columns(text, n):
    return [text[i::n] for i in range(n)]  # @note Every n-th letter, starting at place i: the letters that share one key letter.
# @end

# @step score
def score_shift(counts, shift):
    return sum(counts[(i + shift) % 26] * ENGLISH[i] for i in range(26))  # @note Plain letter i shows up as cipher letter i + shift. A high total means the counts line up with English.

def crack_shift(text):
    counts = count_letters(text)
    return max(range(26), key=lambda s: score_shift(counts, s))  # @note The shift with the best score. On a tie, max keeps the first, which is the lower shift.
# @end

# @step length
def average_ioc(text, n):
    cols = columns(text, n)
    return sum(ioc(c) for c in cols) / n  # @note If n is the key length, each column was locked with one letter, so each looks like English.

def guess_length(text, most=12):
    scores = [average_ioc(text, n) for n in range(1, most + 1)]
    top = max(scores)
    return next(n for n, s in enumerate(scores, 1) if s >= top - 0.006)  # @note A multiple of the true length scores high too, so take the shortest that is close to the top.
# @end

# @step key
n = guess_length(CIPHERTEXT)
key = "".join(chr(65 + crack_shift(c)) for c in columns(CIPHERTEXT, n))  # @note Each column is a Caesar cipher. Crack each one.
plain = "".join(chr(65 + (ord(ch) - ord(key[i % n])) % 26) for i, ch in enumerate(CIPHERTEXT))
print("letters    :", len(CIPHERTEXT))
print(f"length 1   : {average_ioc(CIPHERTEXT, 1):.4f}")
print(f"length {n}   : {average_ioc(CIPHERTEXT, n):.4f}")
print("key length :", n)
print("key        :", key)
print("plain      :", plain[:40])
# @end
