#include <ctype.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* The sample replies: made up for this lesson, except that the hash of "password" is real. No network is used. */
static const char *R_5BAA6[] = {
    "075B2ADBE5876BD30689A245D5279EF4200:269",
    "1296C967D993C36654644B3C11D89D855A3:346",
    "1E4C9B93F3F0682250B6CF8331B7EE68FD8:9800000",
    "302F4D97B83682169D02C574D212D0D0AB3:170",
    "37D0DF52384A679C93E3D01E8A83A202D76:236",
    "5C2B0D3F1A9E47B8826D0F13A5E7C940B21:0",
    "A8C7011220CC902D9FFC5B6FDD8904088B0:51",
    "E8F5CB3F02BDF672D1686C692F47C1D4F48:163",
    "F61166034634547BAD770328C44B56D4F16:373",
    "FA09C3D8E1B5724F60A8D93E27C1B05E4D6:0",
};
static const char *R_D8EEF[] = {
    "147C2AB7E84CAE79E55F640EBF03967CAEF:267",
    "14D78FED1F8A4DF7EF51ABBB23FBE05F71D:157",
    "6A1CF7FC98B6A3ACD88752500E445782DEE:101",
    "6A3AA2D3DEFFE57EC8D31FAF7EB4146A840:327",
    "DAAFBF599660D547AAF18A1E63878F3F310:153",
    "EC768E494BB6658507312503C8D21E46914:80",
    "FFED2FDCB289F5C47C23897FC4F3A2DAA88:305",
};

/* Fills out with the reply for a prefix, lines joined by CRLF. Unknown prefixes give an empty reply. */
static void fetch_range(const char *prefix, char *out, size_t cap) {
    const char **lines = NULL;
    int n = 0;
    if (!strcmp(prefix, "5BAA6")) { lines = R_5BAA6; n = 10; }
    if (!strcmp(prefix, "D8EEF")) { lines = R_D8EEF; n = 7; }
    out[0] = 0;
    for (int i = 0; i < n; i++) {
        if (i) strncat(out, "\r\n", cap - strlen(out) - 1);
        strncat(out, lines[i], cap - strlen(out) - 1);
    }
}

// @step hash
static void sha1_hex(const char *password, char out[41]) {
    unsigned char d[20];
    SHA1((const unsigned char *)password, strlen(password), d);
    for (int i = 0; i < 20; i++) sprintf(out + 2 * i, "%02X", d[i]); /* @note SHA-1 of the UTF-8 bytes, in upper-case hex: 40 characters. The service uses this form. */
}
// @end

// @step split
static void split_hash(const char *h, char prefix[6], char suffix[36]) {
    memcpy(prefix, h, 5); /* @note The prefix goes to the service. The 35-character suffix never leaves this machine. */
    prefix[5] = 0;
    strcpy(suffix, h + 5);
}
// @end

typedef struct { char suffix[36]; long count; } Row;

// @step parse
static int parse_range(const char *body, Row *rows, int cap) {
    int n = 0;
    char *copy = strdup(body), *save = NULL;
    for (char *line = strtok_r(copy, "\r\n", &save); line; line = strtok_r(NULL, "\r\n", &save)) {
        while (isspace((unsigned char)*line)) line++;
        char *colon = strchr(line, ':');
        if (!colon || colon - line != 35) continue; /* @note Blank lines and junk are skipped, not trusted. */
        int ok = 1;
        for (int i = 0; i < 35; i++) ok &= isxdigit((unsigned char)line[i]) != 0;
        size_t dn = strlen(colon + 1);
        while (dn && isspace((unsigned char)colon[dn])) dn--;
        if (!ok || dn == 0 || dn > 15) continue;
        for (size_t i = 1; i <= dn; i++) ok &= isdigit((unsigned char)colon[i]) != 0;
        if (!ok || colon[dn + 1] != 0) continue;
        Row r;
        for (int i = 0; i < 35; i++) r.suffix[i] = (char)toupper((unsigned char)line[i]);
        r.suffix[35] = 0;
        r.count = atol(colon + 1);
        int seen = 0;
        for (int i = 0; i < n; i++) if (!strcmp(rows[i].suffix, r.suffix)) seen = 1;
        if (!seen && n < cap) rows[n++] = r;
    }
    free(copy);
    return n;
}
// @end

// @step find
static long count_in(const Row *rows, int n, const char *suffix) {
    char up[36];
    size_t i = 0;
    for (; suffix[i] && i < 35; i++) up[i] = (char)toupper((unsigned char)suffix[i]);
    up[i] = 0;
    for (int k = 0; k < n; k++) {
        if (!strcmp(rows[k].suffix, up)) return rows[k].count; /* @note A padding row has count 0, so it can never look like a match. */
    }
    return 0;
}
// @end

// @step check
static long check(const char *password, char prefix[6], char suffix[36], Row *rows, int *nrows) {
    char h[41], body[2048];
    sha1_hex(password, h);
    split_hash(h, prefix, suffix);
    fetch_range(prefix, body, sizeof body);
    *nrows = parse_range(body, rows, 64);
    return count_in(rows, *nrows, suffix);
}
// @end

int main(void) {
    const char *pws[] = {"password", "violet-teapot-marsh-47"};
    Row rows[64];
    for (int p = 0; p < 2; p++) {
        char h[41], prefix[6], suffix[36];
        int n;
        long found = check(pws[p], prefix, suffix, rows, &n);
        int pad = 0;
        for (int i = 0; i < n; i++) pad += rows[i].count == 0;
        sha1_hex(pws[p], h);
        printf("%s\n", pws[p]);
        printf("  sha-1   %s\n", h);
        printf("  prefix  %s (sent)\n", prefix);
        printf("  suffix  %s (kept)\n", suffix);
        printf("  reply   %d lines, %d padding\n", n, pad);
        printf("  found   %ld times: %s\n", found, found > 0 ? "breached" : "not breached");
    }
    printf("edge cases\n");
    char body[2048], more[2048];
    fetch_range("5BAA6", body, sizeof body);
    int n = parse_range("", rows, 64);
    printf("  empty reply            : %ld\n", count_in(rows, n, "1E4C9B93F3F0682250B6CF8331B7EE68FD8"));
    n = parse_range(body, rows, 64);
    printf("  lower-case suffix      : %ld\n", count_in(rows, n, "1e4c9b93f3f0682250b6cf8331b7ee68fd8"));
    snprintf(more, sizeof more, "\noops\nAB:3\n%s:x\n%s", R_D8EEF[0], R_D8EEF[1]);
    printf("  junk and blank lines   : %d usable row\n", parse_range(more, rows, 64));
    n = parse_range(body, rows, 64);
    printf("  padding row asked for  : %ld\n", count_in(rows, n, "5C2B0D3F1A9E47B8826D0F13A5E7C940B21"));
    snprintf(more, sizeof more, "%s\n%.35s:999", R_D8EEF[0], R_D8EEF[0]);
    n = parse_range(more, rows, 64);
    printf("  repeated suffix        : %ld\n", count_in(rows, n, "147C2AB7E84CAE79E55F640EBF03967CAEF"));
    char h[41];
    sha1_hex("", h);
    printf("  empty password         : %.5s\n", h);
    return 0;
}
