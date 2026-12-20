// A Merkle tree over eight small files: leaf hashes, pair hashes, the root, a proof for one file, and the check. OpenSSL's libcrypto.
// Tree shape and tag bytes follow RFC 9162 section 2.1 (the same as RFC 6962). Hashes are written as hex text.
#include <stdio.h>
#include <string.h>
#include <openssl/evp.h>

static const char *FILES[8][2] = {{"a.txt", "alpha"}, {"b.txt", "bravo"}, {"c.txt", "charlie"}, {"d.txt", "delta"}, {"e.txt", "echo"}, {"f.txt", "foxtrot"}, {"g.txt", "golf"}, {"h.txt", "hotel"}};
typedef char Hash[65]; // 64 hex characters and the end mark

static void to_hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}
static void from_hex(const char *h, unsigned char *out) {
    for (int i = 0; i < 32; i++) sscanf(h + 2 * i, "%2hhx", &out[i]);
}

// @step leaf
static void leaf_hash(const unsigned char *data, int len, Hash out) {
    unsigned char buf[64], digest[32];
    buf[0] = 0x00; // @note The 00 tag goes in front, so a hashed file can never be mistaken for a hashed pair.
    memcpy(buf + 1, data, len);
    EVP_Digest(buf, 1 + len, digest, NULL, EVP_sha256(), NULL);
    to_hex(digest, 32, out);
}
// @end

// @step node
static void node_hash(const char *left, const char *right, Hash out) {
    unsigned char buf[65], digest[32];
    buf[0] = 0x01; // @note The 01 tag, then the two 32-byte hashes. Order matters: left first.
    from_hex(left, buf + 1);
    from_hex(right, buf + 33);
    EVP_Digest(buf, 65, digest, NULL, EVP_sha256(), NULL);
    to_hex(digest, 32, out);
}
// @end

static int split(int n) {
    int k = 1;
    while (k * 2 < n) k *= 2; // @note k is the largest power of two below the count. 8 leaves split 4 and 4, and 5 leaves split 4 and 1.
    return k;
}

// @step root
static void root(const Hash *hashes, int n, Hash out) {
    if (n == 1) { strcpy(out, hashes[0]); return; } // @note One hash left: that is the root of a tree with one leaf.
    int k = split(n);
    Hash left, right;
    root(hashes, k, left);
    root(hashes + k, n - k, right);
    node_hash(left, right, out); // @note Each side becomes one hash, and the two are paired.
}
// @end

// @step proof
typedef struct { const char *side; Hash hash; } Step;

static int proof(int index, const Hash *hashes, int n, Step *out) { // returns how many steps it wrote
    if (n == 1) return 0; // @note A single leaf needs no help: it is the root.
    int k = split(n);
    if (index < k) {
        int c = proof(index, hashes, k, out);
        out[c].side = "right"; // @note The leaf is in the left half, so the whole right half is folded into one hash and handed over.
        root(hashes + k, n - k, out[c].hash);
        return c + 1;
    }
    int c = proof(index - k, hashes + k, n - k, out);
    out[c].side = "left"; // @note The leaf is in the right half, so the left half is handed over, and it sits on the left.
    root(hashes, k, out[c].hash);
    return c + 1;
}
// @end

// @step verify
static int verify(const char *data, const Step *steps, int count, const char *expected) {
    Hash h, next;
    leaf_hash((const unsigned char *)data, (int)strlen(data), h); // @note Start from the file itself, never from a hash the sender supplies.
    for (int i = 0; i < count; i++) {
        if (strcmp(steps[i].side, "left") == 0) node_hash(steps[i].hash, h, next); // @note Climb one level per step. The side says whether the sibling goes on the left or the right.
        else node_hash(h, steps[i].hash, next);
        strcpy(h, next);
    }
    return strcmp(h, expected) == 0; // @note The root must come from a place you trust, not from the sender of the proof.
}
// @end

static const char *accepted(int ok) { return ok ? "accepted" : "rejected"; }

int main(void) {
    Hash hashes[8], top, pair;
    for (int i = 0; i < 8; i++) leaf_hash((const unsigned char *)FILES[i][1], (int)strlen(FILES[i][1]), hashes[i]);
    root(hashes, 8, top);
    node_hash(hashes[0], hashes[1], pair);
    printf("leaf c.txt       : %s\n", hashes[2]);
    printf("pair a.txt+b.txt : %s\n", pair);
    printf("root of 8 files  : %s\n", top);
    Step steps[8];
    int count = proof(2, hashes, 8, steps);
    printf("proof for c.txt, index 2: %d hashes, %d bytes\n", count, count * 32);
    for (int i = 0; i < count; i++) printf("  %-5s %s\n", steps[i].side, steps[i].hash);
    printf("verify charlie   : %s\n", accepted(verify("charlie", steps, count, top)));
    printf("verify charlie!  : %s\n", accepted(verify("charlie!", steps, count, top)));
    Step swapped[8];
    for (int i = 0; i < count; i++) { swapped[i] = steps[i]; swapped[i].side = strcmp(steps[i].side, "left") == 0 ? "right" : "left"; }
    printf("verify, sides swapped : %s\n", accepted(verify("charlie", swapped, count, top)));
    root(hashes, 5, pair);
    printf("root of 5 files  : %s\n", pair);
    return 0;
}
