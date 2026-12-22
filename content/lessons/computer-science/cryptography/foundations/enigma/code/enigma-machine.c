// An Enigma I with rotors I, II, III (left to right), reflector B, ring settings AAA and a plugboard. C standard library only.
// Wirings and notches: Wikipedia, "Enigma rotor details". Check: thirty A's with start AAA give BDZGOWCXLTKSBTMCDLPBMUQOFXYHCX.
#include <stdio.h>
#include <string.h>

static const char *ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
static const char *ROTORS[3] = {"EKMFLGDQVZNTOWYHXUSPAIBRCJ", "AJDKSIRUXBLHWTMCQGZNPYFVOE", "BDFHJLCPRTXVZNYEIWGAKMUSQO"};
static const int NOTCH[3] = {16, 4, 21}; // Q, E, V: the window letter at which each rotor carries the next one along
static const char *REFLECTOR = "YRUHQSLDPXNGOKMIEBFZCWVJAT";

static int mod26(int n) { return ((n % 26) + 26) % 26; }
static int index_of(const char *s, char ch) { return (int)(strchr(s, ch) - s); }

// @step rotor
static int forward(int c, const char *wiring, int offset) {
    return mod26(index_of(ALPHA, wiring[mod26(c + offset)]) - offset); // @note Shift the letter by the rotor's turn, read the wire, shift back. A turned rotor is a different substitution.
}

static int backward(int c, const char *wiring, int offset) {
    return mod26(index_of(wiring, ALPHA[mod26(c + offset)]) - offset); // @note On the way back the current runs through the same wires the other way: find which wire ends here.
}
// @end

// @step step
static void step(int pos[3]) {
    int mid_on_notch = pos[1] == NOTCH[1];
    int right_on_notch = pos[2] == NOTCH[2];
    if (mid_on_notch) pos[0] = mod26(pos[0] + 1); // @note The left rotor moves only when the middle one sits on its notch.
    if (mid_on_notch || right_on_notch) pos[1] = mod26(pos[1] + 1); // @note The middle rotor moves when the right one is on its notch, and also when it is on its own notch: the double step.
    pos[2] = mod26(pos[2] + 1); // @note The right rotor moves on every key press, like the last digit of an odometer.
}
// @end

// @step letter
static void plug_map(const char *plugs, int m[26]) {
    for (int i = 0; i < 26; i++) m[i] = i;
    for (const char *p = plugs; p[0] && p[1]; p += (p[2] ? 3 : 2)) {
        int a = index_of(ALPHA, p[0]), b = index_of(ALPHA, p[1]);
        m[a] = b; m[b] = a; // @note A cable swaps two letters in both directions.
    }
}

static int press(int c, const int pos[3], const int plug[26]) {
    c = plug[c];
    for (int i = 2; i >= 0; i--) c = forward(c, ROTORS[i], pos[i]); // @note In through the right rotor first.
    c = index_of(ALPHA, REFLECTOR[c]); // @note The reflector pairs the letters up, so a letter is sent back as its partner and never as itself.
    for (int i = 0; i < 3; i++) c = backward(c, ROTORS[i], pos[i]); // @note Back out through the left rotor first.
    return plug[c];
}
// @end

// @step message
static void encrypt(const char *text, const int start[3], const char *plugs, char *out) {
    int pos[3] = {start[0], start[1], start[2]}, plug[26], n = (int)strlen(text);
    plug_map(plugs, plug);
    for (int i = 0; i < n; i++) {
        step(pos); // @note The rotors move before the lamp lights, so the first letter is already at AAB, not AAA.
        out[i] = ALPHA[press(index_of(ALPHA, text[i]), pos, plug)];
    }
    out[n] = 0;
}
// @end

// @step crib
static int crib_offsets(const char *cipher, const char *crib, int *out) {
    int found = 0, n = (int)strlen(cipher), m = (int)strlen(crib);
    for (int at = 0; at + m <= n; at++) {
        int ok = 1;
        for (int i = 0; i < m; i++) if (crib[i] == cipher[at + i]) ok = 0; // @note A letter never becomes itself, so any offset where the guess meets the same letter is impossible.
        if (ok) out[found++] = at;
    }
    return found;
}
// @end

static void window(const char *s, int pos[3]) { for (int i = 0; i < 3; i++) pos[i] = index_of(ALPHA, s[i]); }

int main(void) {
    int aaa[3] = {0, 0, 0}, p[3], spots[64];
    const char *plugs = "AM FI NV PS TU WZ";
    char out[128], again[128], thirty[31], twenty6[27];
    memset(thirty, 'A', 30); thirty[30] = 0;
    memset(twenty6, 'A', 26); twenty6[26] = 0;
    encrypt("AAAAA", aaa, "", out); printf("AAAAA -> %s\n", out);
    encrypt(thirty, aaa, "", out); printf("A x 30 -> %s\n", out);
    encrypt("HELLOWORLD", aaa, "", out); printf("HELLOWORLD -> %s\n", out);
    encrypt("HELLOWORLD", aaa, plugs, out); printf("HELLOWORLD with plugs %s -> %s\n", plugs, out);
    encrypt(out, aaa, plugs, again); printf("back again -> %s\n", again);
    window("ADU", p);
    printf("double step: ADU");
    for (int i = 0; i < 4; i++) { step(p); printf(" %c%c%c", ALPHA[p[0]], ALPHA[p[1]], ALPHA[p[2]]); }
    printf("\n");
    encrypt(twenty6, aaa, "", out);
    printf("A x 26 contains an A: %s\n", strchr(out, 'A') ? "yes" : "no");
    const char *plain = "NOTHINGTOREPORTWETTERBERICHTFROMTHEFLEETTODAY";
    window("QEV", p);
    encrypt(plain, p, plugs, out);
    int found = crib_offsets(out, "WETTERBERICHT", spots), real = (int)(strstr(plain, "WETTERBERICHT") - plain), kept = 0;
    for (int i = 0; i < found; i++) if (spots[i] == real) kept = 1;
    printf("crib WETTERBERICHT in %s: %d of %d offsets possible, true offset %d kept: %s\n", out, found, (int)strlen(out) - 12, real, kept ? "yes" : "no");
    return 0;
}
