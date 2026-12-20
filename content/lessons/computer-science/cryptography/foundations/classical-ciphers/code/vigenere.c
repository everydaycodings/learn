// Caesar and Vigenere on capital letters. For learning only: both are easy to break.
#include <stdio.h>
#include <string.h>

// @step shift
char shift_letter(char ch, int k) {
    int n = ch - 'A'; // @note A is 0, B is 1, and Z is 25.
    return (char)('A' + ((n + k) % 26 + 26) % 26); // @note Add the shift, wrap round after Z with % 26, and turn the number back into a letter. The extra + 26 keeps a negative shift positive.
}
// @end

// @step cipher
void vigenere(const char *text, const char *key, int decrypt, char *out) {
    size_t used = 0, klen = strlen(key);
    for (size_t i = 0; text[i]; i++) {
        char ch = text[i];
        if (ch >= 'A' && ch <= 'Z') {
            int k = key[used % klen] - 'A'; // @note The key letter for this message letter. A means 0, so key A changes nothing.
            out[i] = shift_letter(ch, decrypt ? -k : k); // @note Unlocking is locking with the opposite shift.
            used++; // @note The key moves on only when a letter was locked, so spaces do not use up key letters.
        } else {
            out[i] = ch;
        }
    }
    out[strlen(text)] = 0;
}
// @end

int main(void) {
    // @step demo
    const char *message = "MEET ME AT NOON", *key = "RIVER";
    char locked[64], unlocked[64], caesar[64], shifted[64];
    vigenere(message, key, 0, locked);
    vigenere(locked, key, 1, unlocked);
    vigenere(message, "D", 0, caesar); // @note A key of one letter is a Caesar cipher. D is 3.
    for (size_t i = 0; message[i]; i++) shifted[i] = message[i] == ' ' ? ' ' : shift_letter(message[i], 3);
    shifted[strlen(message)] = 0;
    printf("message   : %s\n", message);
    printf("key       : %s\n", key);
    printf("locked    : %s\n", locked);
    printf("unlocked  : %s\n", unlocked);
    printf("caesar 3  : %s\n", caesar);
    printf("shift 3   : %s\n", shifted);
    // @end
    return 0;
}
