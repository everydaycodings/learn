// Push approval, and prompt bombing against it: prompts with and without number matching, a limit on prompts, expiry, single use and a report button.
// Time and random bytes are passed in, so every run prints the same lines. Standard library only.
#include <stdio.h>
#include <string.h>

#define TTL 60          /* seconds a prompt can be answered */
#define GAP 30          /* the attacker logs in again every 30 seconds */
#define ALICE_GUESS 42  /* the number alice makes up when she has to type one */

static const int BYTES[12] = {37, 150, 88, 121, 9, 64, 173, 52, 110, 29, 143, 76}; /* one fixed random byte per prompt */

// @step pick
static int pick_number(int b) {
    return b < 180 ? 10 + b % 90 : 0; // @note 256 is not a multiple of 90, so bytes from 180 up are thrown away. Every number from 10 to 99 then has the same chance.
}
// @end

// @step server
typedef struct { int number, sent_at; const char *status; } Prompt;
typedef struct { int sent, locked; } Login;

static const char *send_prompt(Login *l, int now, int byte, int limit, Prompt *out) {
    if (l->locked) return "locked"; // @note After alice reports a prompt, the server stops sending and asks for a password reset.
    if (limit > 0 && l->sent >= limit) return "limited"; // @note The limit counts prompts since the last success. NIST SP 800-63B-4 says a verifier should have one.
    int number = pick_number(byte);
    if (number == 0) return "need-another-byte";
    l->sent++;
    out->number = number;
    out->sent_at = now;
    out->status = "pending";
    return "sent";
}

static const char *respond(Login *l, Prompt *p, const char *action, int typed, int now, int matching) {
    if (strcmp(p->status, "pending") != 0) return "used"; // @note One answer per prompt.
    if (now - p->sent_at > TTL) { p->status = "denied"; return "expired"; } // @note A prompt that sat for a minute is dead.
    if (strcmp(action, "report") == 0) { p->status = "reported"; l->locked = 1; return "reported"; }
    if (strcmp(action, "deny") == 0) { p->status = "denied"; return "denied"; }
    if (matching && typed != p->number) { p->status = "denied"; return "wrong-number"; } // @note Without the number on the login screen, a tap proves nothing.
    p->status = "approved";
    l->sent = 0;
    return "approved";
}
// @end

// @step demo
static void show(const char *label, const char *value) { printf("%-26s : %s\n", label, value); }

static void bombing(char *out, size_t size, int matching, int limit, int tap_on, int relay) {
    Login l = {0, 0};
    char refused[96] = "";
    for (int n = 1; n <= 12; n++) {
        int now = (n - 1) * GAP;
        Prompt p;
        if (strcmp(send_prompt(&l, now, BYTES[n - 1], limit, &p), "sent") != 0) {
            snprintf(out, size, "blocked at prompt %d, alice's phone stayed quiet", n);
            return;
        }
        if (n != tap_on) continue; // @note Alice ignores every prompt but one.
        int typed = matching ? (relay ? p.number : ALICE_GUESS) : -1; // @note With a relay page the real number is shown to alice, so she can type it.
        const char *r = respond(&l, &p, "approve", typed, now + 5, matching);
        if (strcmp(r, "approved") == 0) {
            snprintf(out, size, "signed in at prompt %d after %d s", n, now);
            return;
        }
        snprintf(refused, sizeof refused, "; prompt %d %s: alice typed %d, the number was %d", n, r, typed, p.number);
    }
    snprintf(out, size, "not signed in after 12 prompts%s", refused);
}

int main(void) {
    char line[160];
    bombing(line, sizeof line, 0, 0, 7, 0);
    show("no number matching", line);
    bombing(line, sizeof line, 1, 0, 7, 0);
    show("number matching", line);
    bombing(line, sizeof line, 0, 3, 7, 0);
    show("limit of 3 prompts", line);
    bombing(line, sizeof line, 0, 8, 7, 0);
    show("limit of 8 prompts", line);
    bombing(line, sizeof line, 1, 0, 7, 1);
    show("matching, fake page", line);

    Login l = {0, 0};
    Prompt p, q, r, none;
    send_prompt(&l, 0, 37, 0, &p);
    show("approve after 90 s", respond(&l, &p, "approve", p.number, 90, 1));
    send_prompt(&l, 100, 37, 0, &q);
    show("approve on time", respond(&l, &q, "approve", q.number, 110, 1));
    show("approve the same again", respond(&l, &q, "approve", q.number, 111, 1));
    show("byte 200", send_prompt(&l, 120, 200, 0, &none));
    send_prompt(&l, 130, 150, 0, &r);
    show("alice reports it", respond(&l, &r, "report", 0, 135, 1));
    show("next prompt", send_prompt(&l, 160, 88, 0, &none));
    return 0;
}
// @end
