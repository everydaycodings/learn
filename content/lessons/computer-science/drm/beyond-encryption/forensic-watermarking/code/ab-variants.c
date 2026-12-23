// A toy A/B forensic watermark: a 24-bit session ID plus a CRC-8 check, spelled out one bit per segment as variant A (0) or B (1),
// read back from a damaged leak by majority vote, and compared with every known session. A toy of our own, not a real system.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

#define SEGMENTS 160 /* a made-up live event: 160 segments of 6 seconds */
#define ALICE 7381920u
#define BOB 12906054u
#define CAROL 2218377u

// @step crc
static int crc8(const int *data, int n) {
    int c = 0;
    for (int k = 0; k < n; k++) {
        c ^= data[k]; // @note Bring the next byte into the running value.
        for (int i = 0; i < 8; i++) c = (c & 0x80) ? (((c << 1) ^ 0x07) & 0xff) : ((c << 1) & 0xff); // @note Eight times: shift left, and when a 1 falls off the top, XOR in the polynomial 0x07 (7 in hex).
    }
    return c;
}
// @end

// @step frame
static void id_bytes(uint32_t id, int *out) { out[0] = (id >> 16) & 255; out[1] = (id >> 8) & 255; out[2] = id & 255; }
static void frame(uint32_t id, int *f) {
    int b[3];
    id_bytes(id, b);
    int crc = crc8(b, 3);
    for (int i = 0; i < 24; i++) f[i] = (id >> (23 - i)) & 1;
    for (int i = 0; i < 8; i++) f[24 + i] = (crc >> (7 - i)) & 1; // @note 24 bits of ID, then 8 bits of check: 32 bits, most significant first.
}
// @end

// @step schedule
static void schedule(uint32_t id, char *out) {
    int f[32];
    frame(id, f);
    for (int s = 0; s < SEGMENTS; s++) out[s] = f[s % 32] ? 'B' : 'A'; // @note Segment s carries frame bit s mod 32, so the 32 bits repeat five times along 160 segments.
    out[SEGMENTS] = 0;
}
// @end

// @step damage
static void damage(const char *copy, int cut, char *out) {
    for (int s = 0; s < SEGMENTS; s++) {
        char c = copy[s];
        if (s < cut || s % 11 == 5) c = '?'; // @note "?" is a segment that is missing or cannot be read: the first ones were cut off, and every 11th is unreadable.
        else if (s % 29 == 3) c = c == 'A' ? 'B' : 'A'; // @note Every 29th is read the wrong way round.
        out[s] = c;
    }
    out[SEGMENTS] = 0;
}
// @end

// @step read
static int vote(const char *leak, int p) {
    int a = 0, b = 0;
    for (int s = p; s < SEGMENTS; s += 32) { // @note The readings of frame bit p are the segments p, p + 32, p + 64 and so on.
        if (leak[s] == 'A') a++;
        else if (leak[s] == 'B') b++;
    }
    return a == b ? -1 : (b > a ? 1 : 0); // @note Majority of the readable repeats. No readings, or a tie, gives -1: unknown.
}

// returns the ID, or -1 for none; fills unknown and readable
static long extract(const char *leak, int *unknown, int *readable) {
    int bits[32];
    *unknown = 0;
    *readable = 0;
    for (int p = 0; p < 32; p++) {
        bits[p] = vote(leak, p);
        if (bits[p] < 0) (*unknown)++;
    }
    for (int s = 0; s < SEGMENTS; s++) if (leak[s] != '?') (*readable)++;
    if (*unknown) return -1; // @note One unknown bit and there is no ID. The code does not guess.
    long id = 0, check = 0;
    for (int i = 0; i < 24; i++) id = id * 2 + bits[i];
    for (int i = 24; i < 32; i++) check = check * 2 + bits[i];
    int b[3];
    id_bytes((uint32_t)id, b);
    return check == crc8(b, 3) ? id : -1; // @note The check must match the ID. If not, some bits are wrong and nothing is accused.
}
// @end

// @step compare
static int matches(const char *leak, const char *mine) {
    int n = 0;
    for (int s = 0; s < SEGMENTS; s++) if (leak[s] != '?' && leak[s] == mine[s]) n++; // @note Count the readable segments where the leak and this session's schedule agree.
    return n;
}

typedef struct { uint32_t id; int agree; } Rank;
static int by_rank(const void *x, const void *y) {
    const Rank *a = x, *b = y;
    if (a->agree != b->agree) return b->agree - a->agree;
    return a->id < b->id ? -1 : a->id > b->id;
}

static void nearest(const char *leak, char *out) {
    static Rank r[2000];
    r[0].id = ALICE; r[1].id = BOB; r[2].id = CAROL;
    for (uint64_t i = 1, n = 3; n < 2000; i++, n++) r[n].id = (uint32_t)((i * 2654435761ull + 40503) % 16777216); // @note 2000 made-up sessions, alice, bob and carol among them.
    char mine[SEGMENTS + 1];
    for (int n = 0; n < 2000; n++) { schedule(r[n].id, mine); r[n].agree = matches(leak, mine); }
    qsort(r, 2000, sizeof(Rank), by_rank);
    sprintf(out, "%u:%d %u:%d %u:%d", r[0].id, r[0].agree, r[1].id, r[1].agree, r[2].id, r[2].agree); // @note The three sessions that agree with the leak most.
}
// @end

static void mix(const char *a, const char *b, int alternate, char *out) {
    for (int s = 0; s < SEGMENTS; s++) out[s] = (alternate ? s % 2 == 0 : s < SEGMENTS / 2) ? a[s] : b[s];
    out[SEGMENTS] = 0;
}

static void report(const char *label, const char *leak) {
    int unknown, readable;
    long id = extract(leak, &unknown, &readable);
    printf("%s: readable %d unknown %d id ", label, readable, unknown);
    if (id < 0) printf("none\n"); else printf("%ld\n", id);
}

int main(void) {
    char a[SEGMENTS + 1], b[SEGMENTS + 1], d[SEGMENTS + 1], m[SEGMENTS + 1], near[160];
    schedule(ALICE, a);
    schedule(BOB, b);
    int f[32], ib[3];
    frame(ALICE, f);
    id_bytes(ALICE, ib);
    printf("alice frame ");
    for (int i = 0; i < 32; i++) printf("%d", f[i]);
    printf(" crc %d\n", crc8(ib, 3));
    printf("alice copy %.40s\n", a);
    damage(a, 30, d);
    report("damaged (cut 30)", d);
    damage(a, 100, d);
    report("heavy (cut 100)", d);
    const char *names[2] = {"alternate", "halves"};
    for (int k = 0; k < 2; k++) {
        mix(a, b, k == 0, m);
        char label[32];
        sprintf(label, "%s mix", names[k]);
        report(label, m);
        nearest(m, near);
        printf("  nearest %s\n", near);
        printf("  alice %d bob %d\n", matches(m, a), matches(m, b));
    }
    return 0;
}
