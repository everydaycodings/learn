// A toy store whose license server closes on day 100: which purchases still play on which day. All numbers are made up.
#include <stdio.h>
#include <string.h>

#define SHUTDOWN 100

// @step model
// name, kind, last day the device asked the server (-1 never), days one stored license lasts (0 no end)
struct purchase { const char *name, *kind; int last, ttl; };
static const struct purchase PURCHASES[] = {
    {"stream", "stream", -1, 0},      // @note Streamed: the player asks the server for a license on every play.
    {"offline30", "stored", 95, 30},  // @note An offline copy whose license lasts 30 days and was last renewed on day 95.
    {"offline-open", "stored", 60, 0}, // @note An offline copy whose license has no end date, fetched on day 60.
    {"newphone", "stored", -1, 0},    // @note A new phone that never got a license: it first opens the film on day 110.
    {"free", "free", -1, 0},          // @note A file with no DRM at all.
};
// @end

// @step end
static int first_dark_day(const char *kind, int shutdown, int last, int ttl) {
    if (!strcmp(kind, "free")) return -1; // @note Nothing to ask a server for: it never stops.
    if (!strcmp(kind, "stream") || last < 0) return shutdown; // @note Either every play needs the server, or the device never got a license: both end the day the server closes.
    if (ttl == 0) return -1; // @note A stored license with no end plays for as long as the device keeps it.
    return last + ttl > shutdown ? last + ttl : shutdown; // @note A stored license plays until its own end. If that came before the shutdown, the player could renew it until the server closed, so the shutdown date wins.
}
// @end

// @step plays
static int plays_on(int day, int shutdown, int end) {
    if (day < shutdown) return 1; // @note While the server answers, every purchase plays: a missing or old license is simply fetched again.
    return end == -1 || day < end; // @note After it closes, only what already sits on the device plays, and only until its end day.
}
// @end

// @step table
int main(void) {
    printf("store closes its license server on day %d\n", SHUTDOWN);
    for (size_t i = 0; i < sizeof PURCHASES / sizeof PURCHASES[0]; i++) {
        const struct purchase *p = &PURCHASES[i];
        int end = first_dark_day(p->kind, SHUTDOWN, p->last, p->ttl);
        char stop[16];
        if (end == -1) strcpy(stop, "never"); else snprintf(stop, sizeof stop, "%d", end);
        printf("%-13s: stops on day %s;", p->name, stop);
        const int ask[] = {99, 100, 124, 125, 130}; // @note One column for each day we ask about.
        for (int k = 0; k < 5; k++) printf(" %d:%s", ask[k], plays_on(ask[k], SHUTDOWN, end) ? "yes" : "no");
        printf("\n");
    }
    return 0;
}
// @end
