// A tiny blockchain: blocks linked by hashes, a Merkle root of transactions, proof of work, and a checker. OpenSSL's libcrypto.
// Each block's hash is SHA-256 of "previous hash | Merkle root | nonce". A block counts only if its hash starts with K zero bits.
#include <stdio.h>
#include <string.h>
#include <openssl/evp.h>

#define K 8 /* difficulty: the hash must start with 8 zero bits, two hex zeros */
typedef char Hash[65];
typedef struct { Hash prev; const char **txs; int n; long nonce; } Block;

static const char *B1[] = {"alice pays bob 5", "bob pays carol 2"};
static const char *B2[] = {"carol pays dave 1"};
static const char *B3[] = {"dave pays alice 1", "alice pays erin 3"};
static const char *B4[] = {"erin pays bob 2"};
static const char *EDITED[] = {"carol pays dave 100"};

// @step hash
static void sha(const char *text, Hash out) {
    unsigned char d[32];
    EVP_Digest(text, strlen(text), d, NULL, EVP_sha256(), NULL);
    for (int i = 0; i < 32; i++) sprintf(out + 2 * i, "%02x", d[i]);
}

static int zero_bits(const char *h) {
    int n = 0;
    for (; *h; h++) {
        int v = *h <= '9' ? *h - '0' : *h - 'a' + 10;
        if (v == 0) n += 4; // @note A hex zero is four zero bits.
        else {
            int len = 0;
            for (int t = v; t; t >>= 1) len++;
            return n + 4 - len; // @note Inside the first other digit, count the zeros in front of its first 1.
        }
    }
    return n;
}

static void merkle_root(const char **txs, int n, Hash out) {
    if (n == 0) { sha("", out); return; } // @note An empty block still has a root, so the checker never crashes on it.
    Hash level[16]; // room for 15 transactions in this small version
    for (int i = 0; i < n; i++) sha(txs[i], level[i]);
    while (n > 1) {
        if (n % 2) { memcpy(level[n], level[n - 1], 65); n++; } // @note A lone last hash is paired with itself.
        for (int i = 0; i < n; i += 2) {
            char both[130];
            snprintf(both, sizeof both, "%s%s", level[i], level[i + 1]);
            sha(both, level[i / 2]);
        }
        n /= 2;
    }
    memcpy(out, level[0], 65);
}

static void block_hash(const char *prev, const char **txs, int n, long nonce, Hash out) {
    Hash root;
    merkle_root(txs, n, root);
    char text[200];
    snprintf(text, sizeof text, "%s|%s|%ld", prev, root, nonce); // @note Three things go in: the link, the transactions (as one root) and the nonce.
    sha(text, out);
}
// @end

// @step mine
static long mine(const char *prev, const char **txs, int n, int k) {
    Hash h;
    long nonce = 0;
    for (;; nonce++) {
        block_hash(prev, txs, n, nonce, h);
        if (zero_bits(h) >= k) return nonce; // @note No shortcut exists: try the next number. On average 2 to the power k tries.
    }
}
// @end

// @step verify
static void first_bad(const Block *b, int count, int k, char *out) {
    Hash before, own;
    for (int i = 0; i < count; i++) {
        if (i == 0) memset(before, '0', 64), before[64] = 0;
        else block_hash(b[i - 1].prev, b[i - 1].txs, b[i - 1].n, b[i - 1].nonce, before);
        if (strcmp(b[i].prev, before) != 0) { sprintf(out, "block %d (link)", i + 1); return; } // @note This block points at a hash that is not the block before it.
        block_hash(b[i].prev, b[i].txs, b[i].n, b[i].nonce, own);
        if (zero_bits(own) < k) { sprintf(out, "block %d (work)", i + 1); return; } // @note The block's own hash does not start with k zero bits. k comes from the checker, never from the block.
    }
    strcpy(out, "none");
}
// @end

// @step run
int main(void) {
    const char **txs[4] = {B1, B2, B3, B4};
    const int n[4] = {2, 1, 2, 1};
    Block blocks[4];
    long tries[4];
    Hash zero, prev;
    memset(zero, '0', 64), zero[64] = 0;
    memcpy(prev, zero, 65);
    char verdict[40];
    for (int i = 0; i < 4; i++) {
        long nonce = mine(prev, txs[i], n[i], K);
        memcpy(blocks[i].prev, prev, 65);
        blocks[i].txs = txs[i], blocks[i].n = n[i], blocks[i].nonce = nonce;
        block_hash(prev, txs[i], n[i], nonce, prev);
        tries[i] = nonce + 1;
        printf("block %d: nonce %ld, hash %.12s, tries %ld\n", i + 1, nonce, prev, nonce + 1);
    }
    first_bad(blocks, 4, K, verdict);
    printf("first bad block, as mined          : %s\n", verdict);

    Block forged[4];
    memcpy(forged, blocks, sizeof blocks);
    forged[1].txs = EDITED, forged[1].n = 1;
    first_bad(forged, 4, K, verdict);
    printf("block 2 edited, nonce kept         : %s\n", verdict);

    Hash first;
    block_hash(blocks[0].prev, blocks[0].txs, blocks[0].n, blocks[0].nonce, first);
    Block alone[4];
    memcpy(alone, blocks, sizeof blocks);
    memcpy(alone[1].prev, first, 65);
    alone[1].txs = EDITED, alone[1].n = 1, alone[1].nonce = mine(first, EDITED, 1, K);
    first_bad(alone, 4, K, verdict);
    printf("block 2 mined again, rest kept     : %s\n", verdict);

    Block relinked[4];
    memcpy(relinked, forged, sizeof forged); /* fix every link but do no work */
    memcpy(prev, first, 65);
    for (int i = 1; i < 4; i++) {
        memcpy(relinked[i].prev, prev, 65);
        block_hash(prev, relinked[i].txs, relinked[i].n, relinked[i].nonce, prev);
    }
    first_bad(relinked, 4, K, verdict);
    printf("links fixed, no work done          : %s\n", verdict);
    first_bad(relinked, 4, 0, verdict);
    printf("same chain, checker told K = 0     : %s (so never read K from the block)\n", verdict);

    Block redo[4];
    memcpy(redo, blocks, sizeof blocks);
    memcpy(prev, first, 65);
    long spent = 0;
    for (int i = 1; i < 4; i++) {
        if (i == 1) redo[i].txs = EDITED, redo[i].n = 1;
        memcpy(redo[i].prev, prev, 65);
        redo[i].nonce = mine(prev, redo[i].txs, redo[i].n, K);
        block_hash(prev, redo[i].txs, redo[i].n, redo[i].nonce, prev);
        spent += redo[i].nonce + 1;
    }
    first_bad(redo, 4, K, verdict);
    printf("blocks 2 to 4 mined again          : %s, %ld tries (the honest blocks 2 to 4 took %ld)\n", verdict, spent, tries[1] + tries[2] + tries[3]);
    first_bad(blocks, 0, K, verdict);
    printf("empty list of blocks               : %s\n", verdict);
    return 0;
}
// @end
