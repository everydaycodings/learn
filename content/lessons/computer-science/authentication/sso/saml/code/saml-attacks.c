// A model of a SAML 2.0 login: a signed assertion and the checks an app runs, in order. SHA-256 and HMAC come from OpenSSL. Not real XML: use a maintained SAML library in production.
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/hmac.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define IDP "https://login.example.com/idp"        /* the identity provider's entity ID */
#define SP "https://app.example.com/saml/metadata" /* our entity ID: the audience an assertion must name */
#define ACS "https://app.example.com/saml/acs"     /* our assertion consumer service: where the response is posted */
#define KEY "idp-signing-key-4f9a2c"               /* a MODEL: real SAML signs with the IdP's RSA or ECDSA private key and checks with its public key */
#define NOW 1700000000L                            /* the moment the assertion is made */
#define ARRIVES (NOW + 5)                          /* the moment it reaches the app */
#define SKEW 30                                    /* seconds of slack for clocks that disagree */
#define REQ "_9d2e41"                              /* the AuthnRequest alice's login started with */
#define TEXT 4096

// @step parse
typedef struct {
    int depth;
    char name[24];
    int n;
    char k[8][24], v[8][128];
} El;

/* One element per line, two spaces per level, then name key=value ... Returns the number of elements, or -1 for anything else. */
static int parse(const char *text, El *els) {
    char *copy = strdup(text), *save = NULL;
    int count = 0;
    for (char *raw = strtok_r(copy, "\n", &save); raw; raw = strtok_r(NULL, "\n", &save)) {
        int indent = 0;
        while (raw[indent] == ' ') indent++;
        if (!raw[indent]) continue;
        int depth = indent / 2;
        int too_deep = count == 0 ? depth > 0 : depth > els[count - 1].depth + 1;
        if (indent % 2 || too_deep || count == 24) { free(copy); return -1; } /* @note A line that is not well formed makes the whole document invalid. */
        El *e = &els[count];
        e->depth = depth;
        e->n = 0;
        char *word_save = NULL;
        char *word = strtok_r(raw + indent, " ", &word_save);
        snprintf(e->name, sizeof e->name, "%s", word);
        while ((word = strtok_r(NULL, " ", &word_save))) {
            char *eq = strchr(word, '=');
            if (!eq || e->n == 8) { free(copy); return -1; }
            *eq = 0;
            snprintf(e->k[e->n], sizeof e->k[0], "%s", word);
            snprintf(e->v[e->n], sizeof e->v[0], "%s", eq + 1);
            e->n++;
        }
        count++;
    }
    free(copy);
    return count;
}

static int end(const El *els, int count, int i) {
    int j = i + 1;
    while (j < count && els[j].depth > els[i].depth) j++; /* @note An element owns every line below it that is indented further. */
    return j;
}

static const char *attr(const El *e, const char *key) {
    for (int a = 0; a < e->n; a++)
        if (!strcmp(e->k[a], key)) return e->v[a];
    return NULL;
}

/* The attribute `key` of the first element called `name` below element i. */
static const char *get(const El *els, int count, int i, const char *name, const char *key) {
    for (int j = i + 1; j < end(els, count, i); j++)
        if (!strcmp(els[j].name, name)) return attr(&els[j], key);
    return NULL;
}
// @end

// @step canon
/* The exact text a signature covers: element i and everything below it, the Signature inside it left out. */
static void canon(const El *els, int count, int i, char *out) {
    out[0] = 0;
    for (int j = i; j < end(els, count, i); j++) {
        if (j > i && !strcmp(els[j].name, "Signature")) {
            j = end(els, count, j) - 1; /* @note The enveloped-signature rule: a signature never covers itself. */
            continue;
        }
        if (j > i) strcat(out, "\n");
        for (int d = els[i].depth; d < els[j].depth; d++) strcat(out, "  "); /* @note The indent is counted from this element, so moving it deeper changes nothing. */
        strcat(out, els[j].name);
        for (int a = 0; a < els[j].n; a++) {
            strcat(out, " ");
            strcat(out, els[j].k[a]);
            strcat(out, "=");
            strcat(out, els[j].v[a]);
        }
    }
}
// @end

// @step sign
static void to_hex(const unsigned char *bytes, int len, char *out) {
    for (int i = 0; i < len; i++) sprintf(out + 2 * i, "%02x", bytes[i]);
}

static void digest_of(const char *text, char *out) {
    unsigned char sum[32];
    SHA256((const unsigned char *)text, strlen(text), sum); /* @note Step one of XML-DSig: a hash of the exact referenced element. */
    to_hex(sum, 32, out);
}

static void sign(const char *info, char *out) {
    unsigned char mac[EVP_MAX_MD_SIZE];
    unsigned int len = 0;
    HMAC(EVP_sha256(), KEY, (int)strlen(KEY), (const unsigned char *)info, strlen(info), mac, &len); /* @note Step two: sign the small SignedInfo that holds the reference and the digest, not the document. */
    to_hex(mac, (int)len, out);
}
// @end

// @step issue
typedef struct {
    const char *id, *name, *role, *audience, *recipient, *irt;
    long at;
    int no_irt;
} Opts;

/* What the identity provider sends: a response holding one assertion, with its signature inside it. Zero fields mean the defaults. */
static void issue(Opts o, char *out) {
    const char *id = o.id ? o.id : "_a81c05", *name = o.name ? o.name : "alice@example.com", *role = o.role ? o.role : "editor";
    const char *audience = o.audience ? o.audience : SP, *recipient = o.recipient ? o.recipient : ACS, *irt = o.irt ? o.irt : REQ;
    long at = o.at ? o.at : NOW, off = at + 240;
    char conf[64] = "", body[1200], text[1200], digest[65], mac[65];
    if (!o.no_irt) snprintf(conf, sizeof conf, " InResponseTo=%s", irt);
    snprintf(body, sizeof body,
             "Assertion ID=%s\n  Issuer Value=" IDP "\n  Subject NameID=%s\n    SubjectConfirmationData Recipient=%s NotOnOrAfter=%ld%s\n"
             "  Conditions NotBefore=%ld NotOnOrAfter=%ld\n    Audience Value=%s\n  AuthnStatement AuthnInstant=%ld\n  Attribute Name=role Value=%s",
             id, name, recipient, off, conf, at - 60, off, audience, at - 10, role);
    El els[24];
    int count = parse(body, els);
    canon(els, count, 0, text);
    digest_of(text, digest); /* @note Hash the assertion first, without any signature in it. */
    snprintf(text, sizeof text, "Reference=%s;Digest=%s", id, digest);
    sign(text, mac);
    /* @note Then put the signature inside the assertion, as its first child. */
    char *first_end = strchr(body, '\n');
    *first_end = 0;
    snprintf(out, TEXT, "Response ID=_b30c77%s Destination=" ACS "\n  %s\n    Signature Reference=%s Digest=%s SignatureValue=%s\n", conf, body, id, digest, mac);
    for (char *l = strtok(first_end + 1, "\n"); l; l = strtok(NULL, "\n")) {
        strcat(out, "  ");
        strcat(out, l);
        strcat(out, "\n");
    }
    out[strlen(out) - 1] = 0;
}
// @end

// @step verify
typedef struct {
    char pending[4][16];
    int np;
    char seen[8][16];
    long until[8];
    int ns;
} State;

typedef struct { char name[12]; const char *status; char note[260]; } Row;
static Row rows[12];
static int nrows;

/* Record one check. Returns 1 when it failed. */
static int refused(const char *name, const char *bad, const char *ok) {
    snprintf(rows[nrows].name, sizeof rows[0].name, "%s", name);
    rows[nrows].status = bad ? "FAIL" : "pass";
    snprintf(rows[nrows].note, sizeof rows[0].note, "%s", bad ? bad : ok);
    nrows++;
    return bad != NULL;
}
#define STOP(name, bad, ok) do { if (refused(name, bad, ok)) return 0; } while (0)

/* Run every check in order and stop at the first that fails. Returns 1 when accepted, with the name and role filled in. */
static int verify(const char *text, long now, State *st, int allow_unsolicited, char *who, char *role) {
    El els[24];
    char tmp[TEXT], msg[260], note[260];
    nrows = 0;
    int count = parse(text, els);
    snprintf(note, sizeof note, "%d elements", count);
    STOP("parse", count > 0 && !strcmp(els[0].name, "Response") ? NULL : "not a response document", note);
    int n_ids = 0, asserts[24], n_assert = 0;
    const char *dup = NULL;
    for (int i = 0; i < count; i++) {
        const char *id = attr(&els[i], "ID");
        if (id) {
            for (int p = 0; p < i; p++)
                if (attr(&els[p], "ID") && !strcmp(attr(&els[p], "ID"), id)) dup = id;
            n_ids++;
        }
        if (!strcmp(els[i].name, "Assertion")) asserts[n_assert++] = i;
    }
    snprintf(msg, sizeof msg, "ID %s appears twice", dup ? dup : "");
    snprintf(note, sizeof note, "%d IDs, all different", n_ids);
    STOP("ids", dup ? msg : NULL, note); /* @note A lookup by ID must find exactly one element, or two readers can pick different ones. */
    snprintf(msg, sizeof msg, "%d assertions", n_assert);
    STOP("shape", n_assert != 1 ? msg : els[asserts[0]].depth != 1 ? "the assertion is not a direct child of the response" : NULL, "one assertion, depth 1");
    int a = asserts[0]; /* @note From here on the app reads this one element and nothing else in the document. */
    int sig = -1;
    for (int j = a + 1; j < end(els, count, a) && sig < 0; j++)
        if (!strcmp(els[j].name, "Signature")) sig = j;
    const char *aid = attr(&els[a], "ID");
    const char *ref = sig >= 0 ? attr(&els[sig], "Reference") : NULL;
    STOP("reference", sig >= 0 && ref && !strcmp(ref, aid) ? NULL : "the signature does not name this assertion", "signature inside the assertion names its ID");
    const char *want = attr(&els[sig], "Digest"), *value = attr(&els[sig], "SignatureValue");
    char digest[65], mac[65];
    canon(els, count, a, tmp);
    digest_of(tmp, digest);
    snprintf(tmp, sizeof tmp, "Reference=%s;Digest=%s", ref, want);
    sign(tmp, mac);
    const char *bad = NULL;
    if (!want || strcmp(digest, want)) bad = "the digest does not fit the element";
    else if (!value || strlen(value) != 64 || CRYPTO_memcmp(mac, value, 64)) bad = "the signature value is wrong"; /* @note Compare in constant time, like any secret check. */
    STOP("signature", bad, "digest fits, signature value fits");
    const char *issuer = get(els, count, a, "Issuer", "Value");
    snprintf(msg, sizeof msg, "issuer is %s", issuer ? issuer : "");
    STOP("issuer", issuer && !strcmp(issuer, IDP) ? NULL : msg, IDP);
    long nb = atol(get(els, count, a, "Conditions", "NotBefore")), na = atol(get(els, count, a, "Conditions", "NotOnOrAfter"));
    long conf = atol(get(els, count, a, "SubjectConfirmationData", "NotOnOrAfter"));
    const char *late = nb > now + SKEW ? "not yet valid" : now - SKEW >= na ? "expired" : now - SKEW >= conf ? "confirmation expired" : NULL;
    snprintf(note, sizeof note, "valid %ld to %ld, now %ld, slack %d s", nb, na, now, SKEW);
    STOP("time", late, note); /* @note NotOnOrAfter is the first moment it is no longer good, so a time equal to it fails. */
    const char *aud = get(els, count, a, "Audience", "Value");
    snprintf(msg, sizeof msg, "audience is %s", aud ? aud : "");
    STOP("audience", aud && !strcmp(aud, SP) ? NULL : msg, SP);
    const char *rcp = get(els, count, a, "SubjectConfirmationData", "Recipient");
    snprintf(msg, sizeof msg, "recipient is %s", rcp ? rcp : "");
    STOP("recipient", rcp && !strcmp(rcp, ACS) ? NULL : msg, ACS);
    const char *irt = get(els, count, a, "SubjectConfirmationData", "InResponseTo");
    int ours = -1;
    for (int p = 0; irt && p < st->np; p++)
        if (!strcmp(st->pending[p], irt)) ours = p;
    snprintf(msg, sizeof msg, "we sent no request %s", irt ? irt : "");
    snprintf(note, sizeof note, "request %s was ours", irt ? irt : "");
    const char *why = !irt ? (allow_unsolicited ? NULL : "no InResponseTo: nobody asked for this") : ours >= 0 ? NULL : msg;
    STOP("reply", why, irt ? note : "no InResponseTo, IdP-initiated login allowed"); /* @note A response must answer a request this browser's session made. Without one, only if IdP-initiated logins are on. */
    int used = 0;
    for (int s = 0; s < st->ns; s++)
        if (!strcmp(st->seen[s], aid)) used = 1;
    snprintf(msg, sizeof msg, "%s was already used", aid);
    snprintf(note, sizeof note, "%s is new", aid);
    STOP("replay", used ? msg : NULL, note); /* @note The ID list is what stops a captured response with no request in it. */
    if (ours >= 0) snprintf(st->pending[ours], sizeof st->pending[0], "%s", ""); /* @note A request is answered once. */
    snprintf(st->seen[st->ns], sizeof st->seen[0], "%s", aid);
    st->until[st->ns++] = na + SKEW; /* @note Keep the ID until the assertion could no longer pass the time check, then forget it. */
    role[0] = 0;
    for (int j = a + 1; j < end(els, count, a); j++)
        if (!strcmp(els[j].name, "Attribute") && !strcmp(attr(&els[j], "Name"), "role")) snprintf(role, 32, "%s", attr(&els[j], "Value"));
    snprintf(who, 64, "%s", get(els, count, a, "Subject", "NameID"));
    return 1;
}

static void outcome(int accepted, const char *who, const char *role, char *out) {
    if (accepted) snprintf(out, 400, "accepted %s%s%s", who, role[0] ? " role=" : "", role);
    else snprintf(out, 400, "refused %s: %s", rows[nrows - 1].name, rows[nrows - 1].note);
}
// @end

// @step attacks
#define MALLORY "_5c77e0"
#define MAIL "mallory@example.com"

static void wrapped(char *out) {
    char real[TEXT], evil[TEXT];
    issue((Opts){.id = MALLORY, .name = MAIL, .role = "viewer"}, real); /* @note Mallory has a genuine account, so the IdP really signed this assertion for him. */
    issue((Opts){.id = "_evil01", .role = "admin"}, evil); /* @note A made-up assertion for alice, with no signature. */
    char *real_body = strchr(real, '\n') + 1;
    strncpy(out, real, (size_t)(real_body - real));
    out[real_body - real] = 0;
    char *next = NULL;
    for (char *l = strtok_r(strchr(evil, '\n') + 1, "\n", &next); l; l = strtok_r(NULL, "\n", &next)) {
        if (strstr(l, "Signature ")) continue;
        strcat(out, l);
        strcat(out, "\n");
    }
    strcat(out, "  Extensions\n");
    for (char *l = strtok_r(real_body, "\n", &next); l; l = strtok_r(NULL, "\n", &next)) { /* @note The made-up one goes where an app looks. The signed one is hidden one level deeper. */
        strcat(out, "  ");
        strcat(out, l);
        strcat(out, "\n");
    }
    out[strlen(out) - 1] = 0;
}

static void replace(char *text, const char *from, const char *to) {
    char *at = strstr(text, from), tail[TEXT];
    snprintf(tail, sizeof tail, "%s", at + strlen(from));
    snprintf(at, TEXT - (size_t)(at - text), "%s%s", to, tail);
}

static void digest_of_id(const char *doc, const char *id, char *out) {
    El els[24];
    char text[TEXT];
    int count = parse(doc, els);
    for (int i = 0; i < count; i++) {
        const char *v = attr(&els[i], "ID");
        if (v && !strcmp(v, id)) { canon(els, count, i, text); digest_of(text, out); return; }
    }
}

static void run(const char *label, const char *doc, int times, int allow) {
    State st = {.np = 1}; /* @note Each case starts from a fresh app state: one pending request, no used IDs. */
    snprintf(st.pending[0], sizeof st.pending[0], "%s", REQ);
    char who[64], role[32], result[400];
    int ok = 0;
    for (int i = 0; i < times; i++) ok = verify(doc, ARRIVES, &st, allow, who, role);
    outcome(ok, who, role, result);
    printf("%-23s: %s\n", label, result);
}

int main(void) {
    char doc[TEXT], a[65], b[65];
    wrapped(doc);
    digest_of_id(doc, MALLORY, a);
    char own[TEXT];
    issue((Opts){.id = MALLORY, .name = MAIL, .role = "viewer"}, own);
    digest_of_id(own, MALLORY, b);
    printf("moved into Extensions: %s\n", strcmp(a, b) ? "digest changed" : "digest unchanged");
    issue((Opts){0}, doc);
    run("alice, first post", doc, 1, 0);
    wrapped(doc);
    run("wrapped assertion", doc, 1, 0);
    replace(doc, "ID=_evil01", "ID=" MALLORY);
    run("duplicate ID", doc, 1, 0);
    replace(own, MAIL, "alice@example.com");
    run("edited name", own, 1, 0);
    issue((Opts){.audience = "https://wiki.example.com/saml/metadata"}, doc);
    run("another app's audience", doc, 1, 0);
    issue((Opts){.recipient = "https://staging.example.com/saml/acs"}, doc);
    run("another ACS URL", doc, 1, 0);
    issue((Opts){.at = NOW - 600}, doc);
    run("captured long ago", doc, 1, 0);
    issue((Opts){0}, doc);
    run("posted twice", doc, 2, 0);
    issue((Opts){.no_irt = 1}, doc);
    run("IdP-initiated, off", doc, 1, 0);
    run("IdP-initiated, twice", doc, 2, 1);
    issue((Opts){.id = MALLORY, .name = MAIL, .role = "viewer", .irt = "_c5510e"}, doc);
    run("pushed into alice", doc, 1, 0);
    return 0;
}
// @end
