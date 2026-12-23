// The framework side of HTTP authentication: read a challenge that offers several schemes (RFC 9110), choose one, and answer Bearer requests with the right status and error (RFC 6750). Standard library only.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

#define REALM "example.com"
#define OFFER "Bearer realm=\"example.com\", Basic realm=\"example.com, staff\", charset=\"UTF-8\""
#define NOW 1000

typedef struct { const char *token, *scopes; int expires; } Token;
static const Token TOKENS[] = {{"t-9c1e", "read", 2000}, {"t-31d0", "read write", 500}};

// @step parse
typedef struct { char scheme[16]; int n; char key[6][16], val[6][48]; } Challenge;

static void trim(char *s) {
    size_t n = strlen(s), a = 0;
    while (n > 0 && s[n - 1] == ' ') s[--n] = 0;
    while (s[a] == ' ') a++;
    memmove(s, s + a, strlen(s + a) + 1);
}

static void unquote(const char *v, char *out) {
    size_t n = strlen(v);
    if (n < 2 || v[0] != '"' || v[n - 1] != '"') { strcpy(out, v); return; }
    for (size_t i = 1; i + 1 < n; i++) { // @note Drop the quotes, and the backslash of each escape: the character after it is kept as it is.
        if (v[i] == '\\') i++;
        *out++ = v[i];
    }
    *out = 0;
}

static void put(Challenge *c, const char *kv) {
    const char *eq = strchr(kv, '=');
    char k[64], v[96];
    snprintf(k, sizeof k, "%.*s", (int)(eq - kv), kv);
    trim(k);
    for (char *p = k; *p; p++) if (*p >= 'A' && *p <= 'Z') *p += 32;
    snprintf(v, sizeof v, "%s", eq + 1);
    trim(v);
    if (c->n >= 6) return; // room for six parameters
    snprintf(c->key[c->n], 16, "%.15s", k);
    unquote(v, c->val[c->n]);
    c->n++;
}

static int handle(Challenge *out, int n, char *piece) {
    trim(piece);
    if (!*piece) return n;
    char *eq = strchr(piece, '=');
    int is_param = 0;
    if (eq) {
        char name[64];
        snprintf(name, sizeof name, "%.*s", (int)(eq - piece), piece);
        trim(name);
        is_param = strchr(name, ' ') == NULL; // @note No space before the equals sign: a parameter of the challenge before it.
    }
    if (is_param) { put(&out[n - 1], piece); return n; }
    char *sp = strchr(piece, ' '); // @note Otherwise a new challenge begins. The word before the first space is the scheme, and a parameter may follow it.
    memset(&out[n], 0, sizeof out[n]);
    snprintf(out[n].scheme, sizeof out[n].scheme, "%.*s", sp ? (int)(sp - piece) : (int)strlen(piece), piece);
    if (sp) put(&out[n], sp + 1);
    return n + 1;
}

static int parse_challenges(const char *s, Challenge *out) {
    char piece[256];
    size_t len = 0;
    int in_q = 0, n = 0;
    for (size_t i = 0;; i++) {
        char c = s[i];
        if (c == 0 || (c == ',' && !in_q)) { // @note Commas split the list only outside quotes. The realm "example.com, staff" stays in one piece.
            piece[len] = 0;
            n = handle(out, n, piece);
            len = 0;
            if (!c) break;
            continue;
        }
        if (len + 2 >= sizeof piece) return -1; // a piece longer than the buffer: refuse the header
        piece[len++] = c;
        if (in_q && c == '\\' && s[i + 1]) piece[len++] = s[++i]; // @note Inside quotes a backslash makes the next character plain, so \" does not end the string.
        else if (c == '"') in_q = !in_q;
    }
    return n;
}

static const char *param(const Challenge *c, const char *key) {
    for (int i = 0; i < c->n; i++) if (strcmp(c->key[i], key) == 0) return c->val[i];
    return "";
}

static const char *pick(const Challenge *cs, int n, int have_token) {
    static const char *wanted[] = {"digest", "bearer", "basic"}, *name[] = {"Digest", "Bearer", "Basic"};
    for (int w = 0; w < 3; w++) // @note The client goes by its own list, strongest first. RFC 9110 says to choose the most secure scheme it understands.
        for (int i = 0; i < n; i++)
            if (strcasecmp(cs[i].scheme, wanted[w]) == 0 && (w != 1 || have_token)) return name[w]; // @note Scheme names are case-insensitive.
    return "none"; // @note Only schemes the client does not know: it cannot log in.
}
// @end

// @step bearer
static void challenge(char *out, size_t size, const char *k1, const char *v1, const char *k2, const char *v2) {
    int n = snprintf(out, size, "Bearer realm=\"%s\"", REALM);
    if (k1) n += snprintf(out + n, size - n, ", %s=\"%s\"", k1, v1);
    if (k2) snprintf(out + n, size - n, ", %s=\"%s\"", k2, v2);
}

static int has_scope(const char *scopes, const char *need) {
    char all[64], *save, *w;
    snprintf(all, sizeof all, "%s", scopes);
    for (w = strtok_r(all, " ", &save); w; w = strtok_r(NULL, " ", &save)) if (strcmp(w, need) == 0) return 1;
    return 0;
}

static int bearer_reply(const char *header, const char *query, const char *need, char *www, size_t size) {
    const char *tok = NULL;
    www[0] = 0;
    if (header) {
        const char *sp = strchr(header, ' ');
        size_t n = sp ? (size_t)(sp - header) : strlen(header);
        if (n != 6 || strncasecmp(header, "bearer", 6) != 0) { challenge(www, size, NULL, NULL, NULL, NULL); return 401; } // @note Another scheme: the server says what it accepts, and gives no error code.
        if (query) { challenge(www, size, "error", "invalid_request", NULL, NULL); return 400; } // @note Two ways to send a token in one request is a malformed request (RFC 6750 section 3.1).
        tok = sp ? sp + 1 : "";
    } else if (query) { // @note RFC 6750 allows access_token in the URL, RFC 9700 says clients must not use it, so this server refuses it. Logs, history and Referer headers would keep it.
        challenge(www, size, "error", "invalid_request", NULL, NULL);
        return 400;
    } else { // @note No credentials at all: 401 and the bare challenge. RFC 6750 says to leave out the error code, because nothing failed yet.
        challenge(www, size, NULL, NULL, NULL, NULL);
        return 401;
    }
    const Token *rec = NULL;
    for (size_t i = 0; i < sizeof TOKENS / sizeof TOKENS[0]; i++) if (strcmp(TOKENS[i].token, tok) == 0) rec = &TOKENS[i];
    if (!rec) { challenge(www, size, "error", "invalid_token", NULL, NULL); return 401; }
    if (rec->expires <= NOW) { challenge(www, size, "error", "invalid_token", "error_description", "The access token expired"); return 401; } // @note Expired is invalid_token too, and the client may fetch a new token and try again.
    if (!has_scope(rec->scopes, need)) { // @note A real token that lacks the scope is 403: a new login would not help. The scope that is needed goes into the challenge.
        challenge(www, size, "error", "insufficient_scope", "scope", need);
        return 403;
    }
    return 200;
}
// @end

// @step demo
static void line(const char *label, const char *text) { printf("%-23s: %s\n", label, text); }

static void show(const char *label, const char *header, const char *query, const char *need) {
    char www[200], text[260];
    int status = bearer_reply(header, query, need, www, sizeof www);
    snprintf(text, sizeof text, "%d %s", status, www[0] ? www : "OK");
    line(label, text);
}

int main(void) {
    Challenge cs[4];
    char text[64];
    int n = parse_challenges(OFFER, cs);
    snprintf(text, sizeof text, "%s, %s", cs[0].scheme, cs[1].scheme);
    line("challenges", text);
    line("basic realm", param(&cs[1], "realm")); // @note The comma and the space are part of the realm, not a separator.
    line("basic charset", param(&cs[1], "charset"));
    line("no token, client uses", pick(cs, n, 0));
    line("with token, client uses", pick(cs, n, 1));
    Challenge neg[2];
    line("only Negotiate offered", pick(neg, parse_challenges("Negotiate", neg), 1));
    show("no credentials", NULL, NULL, "read");
    show("unknown token", "Bearer t-nope", NULL, "read");
    show("expired token", "Bearer t-31d0", NULL, "read");
    show("token without scope", "Bearer t-9c1e", NULL, "write");
    show("good token", "Bearer t-9c1e", NULL, "read");
    show("token in the URL", NULL, "t-9c1e", "read");
    show("header and URL", "Bearer t-9c1e", "t-9c1e", "read");
    show("Basic sent instead", "Basic YWxpY2U6", NULL, "read");
    return 0;
}
// @end
