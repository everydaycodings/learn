// A server checking a passkey sign-in with OpenSSL 3 (gcc webauthn-flow.c -lcrypto).
// The data is real: Alice's laptop key is the RFC 6979 A.2.5 test key (never use it), and the bytes below were signed with it. A real server gets them from the browser.
// C has no JSON parser in the standard library, so field() below reads this one fixed shape. A real server uses a JSON library.
#include <stdio.h>
#include <stdlib.h>
#include <stdarg.h>
#include <string.h>
#include <openssl/evp.h>
#include <openssl/x509.h>

#define RP_ID "example.com"
#define LIFE 120 /* a challenge is good for two minutes */
#define ISSUED_AT 1000
static const char *ORIGINS[] = {"https://login.example.com"};
static const char *HANDLES[] = {
    "c33365947ebc596bd3176c740ce8b1d9b79597663fae9158be49fa5ec44825091034fb42c9a95f4ea0bf357dd99d32234c751e9e778534a4113dd517456d8650",
    "b79572d09e39423e2911f8b0df89da2a309de66b53ff0bd1d4ad94aca6ecbb4041a67067463fbd63001591673c58c9096f273e382fa21905c18bf29cf466b054"};
typedef struct { const char *name; int account; const char *id; unsigned counter; unsigned be; const char *pub; } Cred;
/* what we stored at registration: id, public key, last counter, backup eligible (account 0 is alice, 1 is bob) */
static const Cred CREDS[3] = {
    {"Alice's laptop", 0, "98ae178307cf96da4d8b9b83d8a0d77b", 7, 0, "0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29fb67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299"},
    {"Alice's phone", 0, "2119a84fb7add84888dd4736502b8b1e", 0, 1, "0478e5d7ab7643e980345c1378cc0c2ae8696340f3839aea8655d134c8f646c3852955cd5d192342eb38c07682c84583abbe283cc60767bf590860d0c5add55789"},
    {"Bob's laptop", 1, "b00d29a939ffa28c4d8b557dadf732d4", 3, 0, "04bb6c563a3e27dc1f028d6915905d77e4c269c3f2498fd9151ff8bee81c54bf0f654579be306baac8370e60eadd92b048a2ad4e8fb365bd739d8fd462a2ae3af5"}};
static const char *ACCOUNTS[] = {"alice", "bob"};
/* issued by this server, one per sign-in page, for sessions s1 to s3 */
static const char *CHALLENGES[3][2] = {
    {"gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk", "s1"}, {"LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28", "s2"}, {"cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ", "s3"}};
static const char CLIENT[] = "{\"type\":\"webauthn.get\",\"challenge\":\"gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk\",\"origin\":\"https://login.example.com\",\"crossOrigin\":false}";
static const char AUTH[] = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000008";
static const char SIG[] = "3044022009582e56bc24e586c60b11038b6b896c00cb4511ece3d8f9864f4816d1f2f25c02204ec83cc72bd1fed2641607db14cec447f811e4d033fdcd2722183ebc36b59a41";
static const char CLIENT_B[] = "{\"type\":\"webauthn.get\",\"challenge\":\"LEkyHQg3qyEiyZvU25nVlrxoqhVdWiJeMqoEUqk5G28\",\"origin\":\"https://login.example.com\",\"crossOrigin\":false}";
static const char AUTH_B[] = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19470500000003";
static const char SIG_B[] = "304402204bc230a358a1ef962523b92e027c3bca29bcc466fd8ec441d9626e01c410846d0220225c91836a7b13e6c08b637d40051cb6a2dfcf77675ecc669deb90ce05caba72";
static const char CLIENT_C[] = "{\"type\":\"webauthn.get\",\"challenge\":\"cFoYxKiPEKzoo6KrvfjVdA93WW8OVNsGPZX9THCknNQ\",\"origin\":\"https://login.example.com\",\"crossOrigin\":false}";
static const char AUTH_C[] = "a379a6f6eeafb9a55e378c118034e2751e682fab9f2d30ab13d2125586ce19471d00000000";
static const char SIG_C[] = "3044022076577f2d6687e709b253a670b9e55e1e8bfa40594d266cad2e36586e7adc64c0022054178e2dfd4542bbadc910a3e441e59916d59c1145dda3566f142efbc4780286";
/* the wrapper that says "a P-256 public key follows" */
static const unsigned char SPKI_P256[] = {0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00};

typedef struct { unsigned counter[3]; int used[3]; } Server;
typedef struct { char name[16]; int ok; char detail[160]; } Line;
typedef struct { Line l[12]; int n; } Lines;

static Server new_server(unsigned laptop_counter) {
    Server s = {{CREDS[0].counter, CREDS[1].counter, CREDS[2].counter}, {0, 0, 0}};
    s.counter[0] = laptop_counter;
    return s;
}
static size_t unhex(const char *s, unsigned char *out) {
    size_t n = strlen(s) / 2;
    for (size_t i = 0; i < n; i++) { unsigned v; sscanf(s + 2 * i, "%2x", &v); out[i] = (unsigned char)v; }
    return n;
}
static void tohex(const unsigned char *b, size_t n, char *out) {
    for (size_t i = 0; i < n; i++) sprintf(out + 2 * i, "%02x", b[i]);
}
static void sha256(const unsigned char *d, size_t n, unsigned char out[32]) {
    unsigned len = 32;
    EVP_Digest(d, n, out, &len, EVP_sha256(), NULL);
}
/* Copy the value of "key" into out. Strings lose their quotes. Returns 0 when it is missing or has an escape. */
static int field(const char *json, const char *key, char *out, size_t cap) {
    char needle[32];
    snprintf(needle, sizeof needle, "\"%s\":", key);
    const char *p = strstr(json, needle);
    if (!p) return 0;
    p += strlen(needle);
    int quoted = *p == '"';
    if (quoted) p++;
    size_t n = 0;
    while (*p && *p != (quoted ? '"' : ',') && *p != (quoted ? '"' : '}')) {
        if (*p == '\\' || n + 1 >= cap) return 0;
        out[n++] = *p++;
    }
    out[n] = 0;
    return quoted ? *p == '"' : n > 0;
}
/* add one line; returns whether the check passed */
static int step(Lines *L, const char *name, int ok, const char *fmt, ...) {
    Line *l = &L->l[L->n++];
    snprintf(l->name, sizeof l->name, "%s", name);
    l->ok = ok;
    va_list ap;
    va_start(ap, fmt);
    vsnprintf(l->detail, sizeof l->detail, fmt, ap);
    va_end(ap);
    return ok;
}

static Lines verify(Server *srv, const char *session, int now, const unsigned char *cred_id, size_t id_len, const unsigned char *handle, size_t handle_len,
                    const char *client, const unsigned char *auth, size_t auth_len, const unsigned char *sig, size_t sig_len) {
    Lines L = {.n = 0};
    char v[96], hx[200];
    // @step lookup
    int ci = -1;
    tohex(cred_id, id_len, hx);
    for (int i = 0; i < 3; i++) if (!strcmp(hx, CREDS[i].id)) ci = i;
    if (!step(&L, "credential", ci >= 0, ci >= 0 ? "found: %s" : "unknown credential id", ci >= 0 ? CREDS[ci].name : "")) return L;
    if (!handle) { /* @note The user was not named before the sign-in, so the answer must say who the passkey belongs to. A passkey with no user handle cannot be used this way. */
        step(&L, "user handle", 0, "no user handle in the response");
        return L;
    }
    tohex(handle, handle_len, hx);
    int mine = !strcmp(hx, HANDLES[CREDS[ci].account]);
    if (!step(&L, "user handle", mine, mine ? "maps to %s" : "handle does not match the credential's account", ACCOUNTS[CREDS[ci].account])) return L; /* @note The handle must belong to the same account as the credential id. Otherwise one account's passkey could be used to claim another account. */
    // @end

    // @step parse
    size_t cl = strlen(client);
    if (cl < 2 || client[0] != '{' || client[cl - 1] != '}' || auth_len < 37) { /* @note Look at lengths before indexing. Authenticator data is at least 37 bytes: 32 for the hash, 1 for flags, 4 for the counter. */
        step(&L, "format", 0, "client data is not JSON or authenticator data is under 37 bytes");
        return L;
    }
    unsigned flags = auth[32];
    unsigned counter = (unsigned)auth[33] << 24 | auth[34] << 16 | auth[35] << 8 | auth[36]; /* @note The counter is four bytes, big-endian: the most significant byte first. */
    // @end

    // @step challenge
    int has = field(client, "type", v, sizeof v);
    if (!step(&L, "type", has && !strcmp(v, "webauthn.get"), "\"%s\"", has ? v : "null")) return L;
    char chal[64] = "";
    field(client, "challenge", chal, sizeof chal);
    int slot = -1;
    for (int i = 0; i < 3; i++) if (!strcmp(chal, CHALLENGES[i][0])) slot = i; /* @note Only a challenge this server issued, for this browser's session, counts. The table is ours, not the client's. */
    int was_used = slot >= 0 && srv->used[slot];
    if (slot >= 0 && !strcmp(CHALLENGES[slot][1], session)) srv->used[slot] = 1; /* @note Burn the challenge on first sight, even if a later check fails. A challenge works once. */
    int age = now - ISSUED_AT, ok = 0;
    char detail[100];
    if (slot < 0) snprintf(detail, sizeof detail, "not one we issued");
    else if (strcmp(CHALLENGES[slot][1], session)) snprintf(detail, sizeof detail, "issued to another session");
    else if (was_used) snprintf(detail, sizeof detail, "already used");
    else if (age >= LIFE) snprintf(detail, sizeof detail, "expired (%d s old, limit %d)", age, LIFE);
    else { ok = 1; snprintf(detail, sizeof detail, "issued %d s ago, first use", age); }
    if (!step(&L, "challenge", ok, "%s", detail)) return L;
    // @end

    // @step origin
    int allowed = 0;
    has = field(client, "origin", v, sizeof v);
    if (has) for (size_t i = 0; i < sizeof ORIGINS / sizeof *ORIGINS; i++) allowed |= strcmp(v, ORIGINS[i]) == 0; /* @note An exact match against our own list. Never strncmp, strstr or "contains": https://login.example.com.evil.test starts with the right text. https://app.example.com has the right RP ID but is not on the list either. */
    char cross[16] = "";
    if (field(client, "crossOrigin", cross, sizeof cross) && !strcmp(cross, "true")) allowed = 0;
    if (!step(&L, "origin", allowed, allowed ? "%s" : "%s is not on our list", has ? v : "null")) return L;
    // @end

    // @step site
    unsigned char h[32];
    sha256((const unsigned char *)RP_ID, strlen(RP_ID), h);
    int right_site = !memcmp(auth, h, 32); /* @note The first 32 bytes must be the SHA-256 of our own RP ID. */
    if (!step(&L, "rpIdHash", right_site, right_site ? "SHA-256 of " RP_ID : "hash of another site")) return L;
    // @end

    // @step flags
    if (!(flags & 0x01)) { step(&L, "flags", 0, "user not present (UP=0)"); return L; } /* @note Bit 0, UP: someone touched the device. */
    if (!(flags & 0x04)) { step(&L, "flags", 0, "user not verified (UV=0)"); return L; } /* @note Bit 2, UV: the device checked a fingerprint, face or PIN. We required it in the options, so we require it here. */
    if ((flags & 0x10) && !(flags & 0x08)) { step(&L, "flags", 0, "BS=1 but BE=0: impossible"); return L; } /* @note Bit 4 (BS, backed up) can only be set when bit 3 (BE, backup eligible) is set. */
    if (((flags >> 3) & 1) != CREDS[ci].be) { step(&L, "flags", 0, "BE differs from the stored value"); return L; } /* @note Backup eligibility is fixed when the passkey is made. If it changes, this is not the passkey we stored. */
    step(&L, "flags", 1, "UP=%u UV=%u BE=%u", flags & 1, (flags >> 2) & 1, (flags >> 3) & 1);
    // @end

    // @step signature
    unsigned char signed_bytes[37 + 32], pub[65];
    memcpy(signed_bytes, auth, 37); /* @note The signed bytes are the authenticator data followed by the SHA-256 of the client data JSON, as exact bytes. Not the JSON itself, and not a re-encoded copy. */
    sha256((const unsigned char *)client, cl, signed_bytes + 37);
    unsigned char spki[sizeof SPKI_P256 + 65];
    memcpy(spki, SPKI_P256, sizeof SPKI_P256);
    unhex(CREDS[ci].pub, pub);
    memcpy(spki + sizeof SPKI_P256, pub, 65);
    const unsigned char *p = spki;
    EVP_PKEY *key = d2i_PUBKEY(NULL, &p, sizeof spki); /* @note d2i_PUBKEY reads the key and checks that the point is on the curve. NULL means refuse. */
    EVP_MD_CTX *ctx = EVP_MD_CTX_new();
    int good = key && ctx && EVP_DigestVerifyInit(ctx, NULL, EVP_sha256(), NULL, key) == 1 &&
               EVP_DigestVerify(ctx, sig, sig_len, signed_bytes, sizeof signed_bytes) == 1; /* @note Exactly 1 means a good signature. 0 is a bad one and a negative number is an error: treat everything but 1 as a refusal. */
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(key);
    if (!step(&L, "signature", good, good ? "valid over %d bytes" : "bad signature", (int)sizeof signed_bytes)) return L;
    // @end

    // @step counter
    unsigned stored = srv->counter[ci];
    if (stored == 0 && counter == 0) step(&L, "counter", 1, "0 and 0: this passkey keeps no count"); /* @note Many synced passkeys always send 0. Both zero means this passkey keeps no count, which is normal. */
    else if (counter > stored) step(&L, "counter", 1, "%u -> %u", stored, counter);
    else step(&L, "counter", 1, "went back: stored %u, got %u; accepted and flagged", stored, counter); /* @note Not higher: a signal, not proof. The passkey may be copied, broken, or two sign-ins raced. We accept the sign-in, flag it, and keep the highest value seen. */
    if (counter > stored) srv->counter[ci] = counter;
    return L;
    // @end
}

static const char *verdict(const Lines *L, char *buf, size_t cap) {
    const Line *l = &L->l[L->n - 1];
    if (!l->ok) snprintf(buf, cap, "rejected: %s", l->detail);
    else snprintf(buf, cap, "%s", strstr(l->detail, "flagged") ? "accepted, flagged" : "accepted");
    return buf;
}

int main(void) {
    // @step cases
    unsigned char a_id[16], phone[16], handle_a[64], handle_b[64], auth[37], sig[80], auth_b[37], sig_b[80], auth_c[37], sig_c[80], other_site[37], flipped[80], bad_id[16], none[1] = {0};
    size_t sig_len = unhex(SIG, sig), sig_b_len = unhex(SIG_B, sig_b), sig_c_len = unhex(SIG_C, sig_c);
    unhex(CREDS[0].id, a_id); unhex(CREDS[1].id, phone);
    unhex(HANDLES[0], handle_a); unhex(HANDLES[1], handle_b);
    unhex(AUTH, auth); unhex(AUTH_B, auth_b); unhex(AUTH_C, auth_c);
    memcpy(other_site, auth, 37); other_site[0] ^= 1;
    memcpy(flipped, sig, sig_len); flipped[sig_len - 1] ^= 1;
    memcpy(bad_id, a_id, 16); bad_id[0] ^= 1;
    char verdict_buf[200], lookalike[200], app_origin[200];
    snprintf(lookalike, sizeof lookalike, "{\"type\":\"webauthn.get\",\"challenge\":\"gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk\",\"origin\":\"https://login.example.com.evil.test\",\"crossOrigin\":false}");
    snprintf(app_origin, sizeof app_origin, "{\"type\":\"webauthn.get\",\"challenge\":\"gjNGPENM6Ay5mt5iVnphvalvy62fNsaIqlbodGsjSRk\",\"origin\":\"https://app.example.com\",\"crossOrigin\":false}");

    puts("== genuine sign-in");
    Server srv = new_server(7);
    Lines first = verify(&srv, "s1", 1012, a_id, 16, handle_a, 64, CLIENT, auth, 37, sig, sig_len);
    for (int i = 0; i < first.n; i++) printf("  %-12s %s %s\n", first.l[i].name, first.l[i].ok ? "ok  " : "FAIL", first.l[i].detail);
    printf("  => %s\n", verdict(&first, verdict_buf, sizeof verdict_buf));

    struct { const char *name; Server *srv; const char *session; int now; const unsigned char *id; const unsigned char *handle; const char *client; const unsigned char *auth; size_t auth_len; const unsigned char *sig; size_t sig_len; } cases[] = {
        {"same answer again", &srv, "s1", 1012, a_id, handle_a, CLIENT, auth, 37, sig, sig_len},
        {"lookalike origin", NULL, "s1", 1012, a_id, handle_a, lookalike, auth, 37, sig, sig_len},
        {"origin app.example.com", NULL, "s1", 1012, a_id, handle_a, app_origin, auth, 37, sig, sig_len},
        {"other site's hash", NULL, "s1", 1012, a_id, handle_a, CLIENT, other_site, 37, sig, sig_len},
        {"another account's handle", NULL, "s1", 1012, a_id, handle_b, CLIENT, auth, 37, sig, sig_len},
        {"no user handle", NULL, "s1", 1012, a_id, NULL, CLIENT, auth, 37, sig, sig_len},
        {"unknown credential id", NULL, "s1", 1012, bad_id, handle_a, CLIENT, auth, 37, sig, sig_len},
        {"challenge too old", NULL, "s1", 1130, a_id, handle_a, CLIENT, auth, 37, sig, sig_len},
        {"challenge of another session", NULL, "s2", 1012, a_id, handle_a, CLIENT, auth, 37, sig, sig_len},
        {"flipped signature", NULL, "s1", 1012, a_id, handle_a, CLIENT, auth, 37, flipped, sig_len},
        {"empty signature", NULL, "s1", 1012, a_id, handle_a, CLIENT, auth, 37, none, 0},
        {"36-byte auth data", NULL, "s1", 1012, a_id, handle_a, CLIENT, auth, 36, sig, sig_len},
        {"empty client data", NULL, "s1", 1012, a_id, handle_a, "", auth, 37, sig, sig_len},
        {"counter went back", NULL, "s2", 1012, a_id, handle_a, CLIENT_B, auth_b, 37, sig_b, sig_b_len},
        {"synced passkey, counter 0", NULL, "s3", 1012, phone, handle_a, CLIENT_C, auth_c, 37, sig_c, sig_c_len},
    };
    for (size_t i = 0; i < sizeof cases / sizeof *cases; i++) {
        Server fresh = new_server(i == 13 ? 8 : 7); /* the "counter went back" case starts with a laptop whose stored counter is already 8 */
        Lines L = verify(cases[i].srv ? cases[i].srv : &fresh, cases[i].session, cases[i].now, cases[i].id, 16, cases[i].handle, 64, cases[i].client, cases[i].auth, cases[i].auth_len, cases[i].sig, cases[i].sig_len);
        const Line *last = &L.l[L.n - 1];
        printf("%-28s: %s%s%s%s\n", cases[i].name, verdict(&L, verdict_buf, sizeof verdict_buf), last->ok && !strcmp(last->name, "counter") ? "  [" : "", last->ok && !strcmp(last->name, "counter") ? last->detail : "", last->ok && !strcmp(last->name, "counter") ? "]" : "");
    }
    // @end
    return 0;
}
