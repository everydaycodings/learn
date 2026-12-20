// An append-only log kept as a Merkle tree: inclusion proofs, consistency proofs, and what the checks refuse. OpenSSL's libcrypto.
// The tree and both checks follow RFC 9162 section 2.1 (the same tree as RFC 6962). Hashes are written as hex text.
#include <stdio.h>
#include <string.h>
#include <openssl/evp.h>

static const char *TEXTS[11] = {"alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet", "kilo"}; // a.txt to k.txt
typedef char Hash[65]; // 64 hex characters and the end mark

// @step tree
static void to_hex(const unsigned char *b, int n, char *out) {
    for (int i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}
static void from_hex(const char *h, unsigned char *out) {
    for (int i = 0; i < 32; i++) sscanf(h + 2 * i, "%2hhx", &out[i]);
}

static void leaf_hash(const unsigned char *data, int len, char *out) {
    unsigned char buf[80], digest[32];
    buf[0] = 0x00; // @note The 00 tag marks a file.
    memcpy(buf + 1, data, len);
    EVP_Digest(buf, 1 + len, digest, NULL, EVP_sha256(), NULL);
    to_hex(digest, 32, out);
}

static void node_hash(const char *left, const char *right, char *out) {
    unsigned char buf[65], digest[32];
    buf[0] = 0x01; // @note The 01 tag marks a pair.
    from_hex(left, buf + 1);
    from_hex(right, buf + 33);
    EVP_Digest(buf, 65, digest, NULL, EVP_sha256(), NULL);
    to_hex(digest, 32, out);
}

static int split(int n) {
    int k = 1;
    while (k * 2 < n) k *= 2; // @note The largest power of two below n.
    return k;
}

static void root(const Hash *hs, int n, char *out) {
    if (n == 1) { strcpy(out, hs[0]); return; }
    int k = split(n);
    Hash l, r;
    root(hs, k, l);
    root(hs + k, n - k, r);
    node_hash(l, r, out);
}
// @end

// @step inclusion
static int inclusion_path(int m, const Hash *hs, int n, Hash *out) { // returns how many hashes it wrote
    if (n == 1) return 0;
    int k = split(n), c;
    if (m < k) { c = inclusion_path(m, hs, k, out); root(hs + k, n - k, out[c]); } // @note Only hashes travel. Which side each one is on is worked out from the index and the size.
    else { c = inclusion_path(m - k, hs + k, n - k, out); root(hs, k, out[c]); }
    return c + 1;
}

static int verify_inclusion(int index, int size, const char *leaf, const Hash *path, int count, const char *trusted) {
    if (index < 0 || index >= size) return 0; // @note A position outside the log is refused before any hashing.
    int fn = index, sn = size - 1; // @note fn follows the leaf's position, sn follows the last leaf's. They show the side at each level.
    Hash r, next;
    strcpy(r, leaf);
    for (int i = 0; i < count; i++) {
        if (sn == 0) return 0; // @note The proof has more hashes than the tree is tall.
        if ((fn & 1) || fn == sn) {
            node_hash(path[i], r, next); // @note The sibling is on the left. (When fn equals sn, the sibling is a hash of a smaller left part.)
            while (!(fn & 1) && fn != 0) { fn >>= 1; sn >>= 1; } // @note Skip the levels where this branch had no sibling at all.
        } else node_hash(r, path[i], next);
        strcpy(r, next);
        fn >>= 1; sn >>= 1;
    }
    return sn == 0 && strcmp(r, trusted) == 0; // @note The proof must use up exactly the right number of hashes, and reach the trusted root.
}
// @end

// @step consistency
static int consistency_proof(int m, const Hash *hs, int n, int known, Hash *out) {
    if (m == n) {
        if (known) return 0;
        root(hs, n, out[0]);
        return 1;
    }
    int k = split(n), c;
    if (m <= k) { c = consistency_proof(m, hs, k, known, out); root(hs + k, n - k, out[c]); } // @note The old tree is either the left part of the new one, or its left part plus something inside the right part.
    else { c = consistency_proof(m - k, hs + k, n - k, 0, out); root(hs, k, out[c]); }
    return c + 1;
}

static int verify_consistency(int first, int second, const char *first_root, const char *second_root, const Hash *proof, int count) {
    if (!(first > 0 && first < second) || count == 0) return 0;
    Hash path[16];
    int len = 0;
    if ((first & (first - 1)) == 0) strcpy(path[len++], first_root); // @note When the old size is a power of two, the old root is itself one of the nodes.
    for (int i = 0; i < count; i++) strcpy(path[len++], proof[i]);
    int fn = first - 1, sn = second - 1;
    while (fn & 1) { fn >>= 1; sn >>= 1; }
    Hash fr, sr, next;
    strcpy(fr, path[0]); // @note Rebuild BOTH roots from the same hashes: the old one and the new one.
    strcpy(sr, path[0]);
    for (int i = 1; i < len; i++) {
        if (sn == 0) return 0;
        if ((fn & 1) || fn == sn) {
            node_hash(path[i], fr, next); strcpy(fr, next);
            node_hash(path[i], sr, next); strcpy(sr, next);
            while (!(fn & 1) && fn != 0) { fn >>= 1; sn >>= 1; }
        } else { node_hash(sr, path[i], next); strcpy(sr, next); }
        fn >>= 1; sn >>= 1;
    }
    return strcmp(fr, first_root) == 0 && strcmp(sr, second_root) == 0 && sn == 0; // @note Both rebuilt roots must match the heads we hold, and the proof must be used up.
}
// @end

static const char *word(int ok) { return ok ? "accepted" : "refused"; }

int main(void) {
    Hash leaves[11], head5, head8, head11;
    for (int i = 0; i < 11; i++) leaf_hash((const unsigned char *)TEXTS[i], (int)strlen(TEXTS[i]), leaves[i]);
    root(leaves, 5, head5); // @note A head is what we saved when the log had that many entries.
    root(leaves, 8, head8);
    root(leaves, 11, head11);
    printf("head at 5 entries  : %s\n", head5);
    printf("head at 8 entries  : %s\n", head8);
    printf("head at 11 entries : %s\n", head11);
    Hash p2[16], p10[16], c58[16], c811[16];
    int n2 = inclusion_path(2, leaves, 11, p2), n10 = inclusion_path(10, leaves, 11, p10);
    printf("c.txt in 11 : proof length %d, %s\n", n2, word(verify_inclusion(2, 11, leaves[2], p2, n2, head11)));
    printf("k.txt in 11 : proof length %d, %s\n", n10, word(verify_inclusion(10, 11, leaves[10], p10, n10, head11)));
    int n58 = consistency_proof(5, leaves, 8, 1, c58), n811 = consistency_proof(8, leaves, 11, 1, c811);
    printf("5 -> 8      : proof length %d, %s\n", n58, word(verify_consistency(5, 8, head5, head8, c58, n58)));
    printf("8 -> 11     : proof length %d, %s\n", n811, word(verify_consistency(8, 11, head8, head11, c811, n811)));

    // @step attacks
    puts("attacks");
    Hash forged, extra[16], r1, r2;
    leaf_hash((const unsigned char *)"charlie!", 8, forged);
    printf("  edited file charlie!         : %s\n", word(verify_inclusion(2, 11, forged, p2, n2, head11)));
    printf("  real file at index 3         : %s\n", word(verify_inclusion(3, 11, leaves[2], p2, n2, head11)));
    printf("  index 11 in a log of 11      : %s\n", word(verify_inclusion(11, 11, leaves[10], p10, n10, head11)));
    printf("  one hash cut from the proof  : %s\n", word(verify_inclusion(2, 11, leaves[2], p2 + 1, n2 - 1, head11)));
    memcpy(extra, p2, sizeof(Hash) * n2);
    strcpy(extra[n2], leaves[0]);
    printf("  one hash added to the proof  : %s\n", word(verify_inclusion(2, 11, leaves[2], extra, n2 + 1, head11)));
    unsigned char inner[64]; // @note 64 bytes: the two children of the node above leaves 0 to 3.
    root(leaves, 2, r1);
    root(leaves + 2, 2, r2);
    from_hex(r1, inner);
    from_hex(r2, inner + 32);
    Hash fake, two[2];
    leaf_hash(inner, 64, fake);
    root(leaves + 4, 4, two[0]);
    root(leaves + 8, 3, two[1]);
    printf("  two child hashes as a file   : %s\n", word(verify_inclusion(0, 11, fake, two, 2, head11)));
    Hash evil[11], evil_path[16];
    memcpy(evil, leaves, sizeof(evil));
    leaf_hash((const unsigned char *)"evil", 4, evil[2]);
    int ne = inclusion_path(2, evil, 11, evil_path);
    printf("  evil.txt with its own root   : %s\n", word(verify_inclusion(2, 11, evil[2], evil_path, ne, head11))); // @note We check against OUR saved head. The root that arrives with the proof is never used.
    Hash rewritten[11], rw_root, rw_proof[16];
    memcpy(rewritten, leaves, sizeof(rewritten));
    leaf_hash((const unsigned char *)"alpha!", 6, rewritten[0]);
    root(rewritten, 11, rw_root);
    int nr = consistency_proof(8, rewritten, 11, 1, rw_proof);
    printf("  history rewritten (a.txt)    : %s\n", word(verify_consistency(8, 11, head8, rw_root, rw_proof, nr)));
    Hash doubled[4], d3, d4;
    memcpy(doubled, leaves, sizeof(Hash) * 3);
    memcpy(doubled[3], leaves[2], sizeof(Hash));
    root(leaves, 3, d3);
    root(doubled, 4, d4);
    printf("  [a,b,c] and [a,b,c,c]        : %s\n", strcmp(d3, d4) == 0 ? "same root" : "different roots");
    // @end
    return 0;
}
