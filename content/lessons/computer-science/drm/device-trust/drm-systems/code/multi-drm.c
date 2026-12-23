// Decide which devices can play each packaging plan, and what each plan costs in stored video.
// Build: gcc multi-drm.c -o multi-drm
#include <stdio.h>
#include <string.h>

#define SET_BYTES ((400000L + 800000 + 2800000 + 5000000 + 128000) * 6)  // bits per second of every rung and the audio, times 6: 48 seconds, divided by 8 bits in a byte

enum { WIDEVINE, PLAYREADY, FAIRPLAY, NSYS };
static const char *SYSTEM_IDS[NSYS] = {"widevine", "playready", "fairplay"};
static const char *SYSTEM_NAMES[NSYS] = {"Widevine", "PlayReady", "FairPlay"};
enum { CENC = 1, CBCS = 2 };  // bit flags: a device supports a set of schemes per system
// A device lists cenc first, a plan lists the scheme it prefers first (cbcs).
static const char *scheme_names(int m, int plan) { return m == 3 ? (plan ? "cbcs and cenc" : "cenc and cbcs") : m == CENC ? "cenc" : "cbcs"; }

typedef struct { const char *name; int has[NSYS]; } Device;
static const Device DEVICES[] = {
  {"Alice's Android phone, Chrome", {CENC | CBCS, 0, 0}},
  {"Alice's iPhone, Safari", {0, 0, CBCS}},
  {"Alice's laptop, Edge", {CENC | CBCS, 0, 0}},
  {"Bob's older TV, PlayReady 3", {0, CENC, 0}},
};
typedef struct { const char *name; int schemes; int systems[NSYS]; int nsys; } Plan;
static const Plan PLANS[] = {
  {"cbcs, Widevine and PlayReady", CBCS, {WIDEVINE, PLAYREADY}, 2},
  {"cbcs, all three systems", CBCS, {WIDEVINE, PLAYREADY, FAIRPLAY}, 3},
  {"cenc, all three systems", CENC, {WIDEVINE, PLAYREADY, FAIRPLAY}, 3},
  {"cbcs and cenc, all three systems", CENC | CBCS, {WIDEVINE, PLAYREADY, FAIRPLAY}, 3},
};

// @step plays
// Returns 1 when the device plays, and writes the reason to why.
static int plays(const Device *d, const Plan *p, char *why) {
  int usable[NSYS], n = 0;
  for (int i = 0; i < p->nsys; i++) if (d->has[p->systems[i]]) usable[n++] = p->systems[i];  // @note The plan's key lines the device can read at all. A system the device lacks is skipped, as a player skips a ContentProtection entry it does not know.
  if (n == 0) {
    strcpy(why, "the plan signals ");
    for (int i = 0; i < p->nsys; i++) { if (i) strcat(why, ", "); strcat(why, SYSTEM_NAMES[p->systems[i]]); }
    strcat(why, "; this device has none of them");
    return 0;
  }
  for (int i = 0; i < n; i++)
    for (int scheme = CBCS; scheme >= CENC; scheme >>= 1)
      if ((p->schemes & scheme) && (d->has[usable[i]] & scheme)) {  // @note Having the system is not enough: the device must also decrypt the scheme the segments use.
        sprintf(why, "%s with %s", SYSTEM_NAMES[usable[i]], scheme == CENC ? "cenc" : "cbcs");
        return 1;
      }
  strcpy(why, "has ");
  for (int i = 0; i < n; i++) { if (i) strcat(why, ", "); sprintf(why + strlen(why), "%s only %s", SYSTEM_NAMES[usable[i]], scheme_names(d->has[usable[i]], 0)); }
  sprintf(why + strlen(why), ", the plan encrypts with %s", scheme_names(p->schemes, 1));
  return 0;
}
// @end

// @step plan
// Returns NULL when the plan is fine, or the reason it is not. A cenc-only plan with FairPlay is allowed but gets a warning.
static const char *check_plan(const char *scheme, const char *system, char *buf) {
  if (!scheme || !system) return "a plan needs at least one scheme and one system";
  int known = 0;
  for (int i = 0; i < NSYS; i++) if (strcmp(system, SYSTEM_IDS[i]) == 0) known = 1;
  if (!known) { sprintf(buf, "unknown system %s", system); return buf; }
  if (strcmp(scheme, "cenc") != 0 && strcmp(scheme, "cbcs") != 0) { sprintf(buf, "unknown scheme %s", scheme); return buf; }
  return NULL;
}

static const char *warning(const Plan *p) {
  for (int i = 0; i < p->nsys; i++)
    if (p->systems[i] == FAIRPLAY && p->schemes == CENC) return "FairPlay is cbcs only: Apple devices will not play this";  // @note FairPlay for fragmented MP4 is cbcs only, so a cenc-only plan leaves every Apple device out. This is a warning, not an error.
  return NULL;
}

static void megabytes(char *out, int sets) {
  long tenths = (SET_BYTES * sets + 50000) / 100000;  // @note Each scheme is a separate full copy of every segment, so two schemes store twice as much.
  sprintf(out, "%ld.%ld", tenths / 10, tenths % 10);
}
// @end

// @step show
int main(void) {
  char why[300], mb[16], buf[80];
  for (int i = 0; i < 4; i++) {
    const Plan *p = &PLANS[i];
    int sets = (p->schemes & CENC ? 1 : 0) + (p->schemes & CBCS ? 1 : 0);
    megabytes(mb, sets);
    printf("plan %s: %d set%s, %s MB, %d systems\n", p->name, sets, sets > 1 ? "s" : "", mb, p->nsys);
    if (warning(p)) printf("  warning: %s\n", warning(p));
    for (int k = 0; k < 4; k++) {
      int ok = plays(&DEVICES[k], p, why);
      printf("  %s: %s (%s)\n", DEVICES[k].name, ok ? "plays" : "fails", why);
    }
  }
  const char *e;
  if ((e = check_plan("cbcs", NULL, buf))) printf("no systems: refused: %s\n", e);
  if ((e = check_plan("cbcs", "marlin", buf))) printf("unknown system: refused: %s\n", e);
  if ((e = check_plan("cbc1", "widevine", buf))) printf("unknown scheme: refused: %s\n", e);
  return 0;
}
// @end
