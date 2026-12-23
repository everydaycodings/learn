/* Read a DASH manifest (MPD): a small XML reader, templates and timelines, and the content protection elements. */
/* Run with: gcc dash-parse.c -o dash-parse && ./dash-parse */
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char *MPD =
    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
    "<MPD xmlns=\"urn:mpeg:dash:schema:mpd:2011\" xmlns:cenc=\"urn:mpeg:cenc:2013\" profiles=\"urn:mpeg:dash:profile:isoff-live:2011\" type=\"static\" mediaPresentationDuration=\"PT48S\" minBufferTime=\"PT4S\">\n"
    "  <Period id=\"1\" start=\"PT0S\">\n"
    "    <AdaptationSet contentType=\"video\" mimeType=\"video/mp4\" segmentAlignment=\"true\" startWithSAP=\"1\">\n"
    "      <ContentProtection schemeIdUri=\"urn:mpeg:dash:mp4protection:2011\" value=\"cbcs\" cenc:default_KID=\"7c745cac-571c-f7d7-4128-e25c83c9a84e\"/>\n"
    "      <ContentProtection schemeIdUri=\"urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed\"/>\n"
    "      <ContentProtection schemeIdUri=\"urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95\"/>\n"
    "      <SegmentTemplate timescale=\"1000\" duration=\"6000\" initialization=\"$RepresentationID$/init.mp4\" media=\"$RepresentationID$/seg_$Number$.m4s\"/>\n"
    "      <Representation id=\"v240\" bandwidth=\"400000\" width=\"426\" height=\"240\" codecs=\"avc1.42c01e\"/>\n"
    "      <Representation id=\"v360\" bandwidth=\"800000\" width=\"640\" height=\"360\" codecs=\"avc1.4d401e\"/>\n"
    "      <Representation id=\"v720\" bandwidth=\"2800000\" width=\"1280\" height=\"720\" codecs=\"avc1.64001f\"/>\n"
    "      <Representation id=\"v1080\" bandwidth=\"5000000\" width=\"1920\" height=\"1080\" codecs=\"avc1.640028\"/>\n"
    "    </AdaptationSet>\n"
    "    <AdaptationSet contentType=\"audio\" mimeType=\"audio/mp4\" lang=\"en\">\n"
    "      <ContentProtection schemeIdUri=\"urn:mpeg:dash:mp4protection:2011\" value=\"cbcs\" cenc:default_KID=\"7c745cac-571c-f7d7-4128-e25c83c9a84e\"/>\n"
    "      <ContentProtection schemeIdUri=\"urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed\"/>\n"
    "      <ContentProtection schemeIdUri=\"urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95\"/>\n"
    "      <SegmentTemplate timescale=\"48000\" initialization=\"$RepresentationID$/init.mp4\" media=\"$RepresentationID$/t$Time$.m4s\">\n"
    "        <SegmentTimeline>\n"
    "          <S t=\"0\" d=\"288000\" r=\"7\"/>\n"
    "        </SegmentTimeline>\n"
    "      </SegmentTemplate>\n"
    "      <Representation id=\"a1\" bandwidth=\"128000\" codecs=\"mp4a.40.2\" audioSamplingRate=\"48000\"/>\n"
    "    </AdaptationSet>\n"
    "  </Period>\n"
    "</MPD>\n";

#define MPD_URL "https://cdn.example.com/lighthouse/dash/manifest.mpd"

static char err[128]; /* the reason the last parse failed */

// @step xml
typedef struct { char name[32]; char raw[500]; int parent; } Node;
static Node nodes[128];
static int node_count;

/* Every element in document order, with the text of its attributes and the index of its parent. Returns -1 on a broken tag. */
static int parse_xml(const char *text) {
    int stack[32], depth = 0;
    const char *p = text;
    node_count = 0;
    while ((p = strchr(p, '<'))) {
        if (strncmp(p, "<!--", 4) == 0) { const char *e = strstr(p, "-->"); if (!e) break; p = e + 3; continue; }
        if (p[1] == '?') { const char *e = strstr(p, "?>"); if (!e) break; p = e + 2; continue; }
        const char *gt = strchr(p, '>');
        if (!gt) { snprintf(err, sizeof err, "unfinished tag"); return -1; }
        if (p[1] == '/') { if (depth > 0) depth--; p = gt + 1; continue; }
        int self_closing = gt[-1] == '/';
        const char *inner = p + 1;
        size_t len = (size_t)(gt - inner) - (self_closing ? 1 : 0);
        size_t name_len = 0;
        while (name_len < len && !isspace((unsigned char)inner[name_len])) name_len++;
        if (node_count >= 128 || name_len >= sizeof nodes[0].name || len - name_len >= sizeof nodes[0].raw) { snprintf(err, sizeof err, "too big for this listing"); return -1; }
        Node *n = &nodes[node_count];
        memcpy(n->name, inner, name_len); n->name[name_len] = 0;
        memcpy(n->raw, inner + name_len, len - name_len); n->raw[len - name_len] = 0;
        n->parent = depth > 0 ? stack[depth - 1] : -1; // @note A node remembers its parent, so "the children of this AdaptationSet" is a filter. Text, entities and namespaces are not handled: this is a small reader, not an XML parser.
        if (!self_closing && depth < 32) stack[depth++] = node_count;
        node_count++;
        p = gt + 1;
    }
    return 0;
}

/* Copy the value of name="..." from a tag's attribute text. The name must follow a space, so d does not match id. Returns 1 if found. */
static int xattr(const char *raw, const char *name, char *out, size_t cap) {
    char needle[64];
    snprintf(needle, sizeof needle, " %s=\"", name);
    const char *at = strstr(raw, needle);
    out[0] = 0;
    if (!at) return 0;
    const char *start = at + strlen(needle), *end = strchr(start, '"');
    if (!end) return 0;
    size_t len = (size_t)(end - start);
    if (len >= cap) len = cap - 1;
    memcpy(out, start, len);
    out[len] = 0;
    return 1;
}

static int kids(int parent, const char *name, int *out, int max) {
    int n = 0;
    for (int i = 0; i < node_count && n < max; i++)
        if (nodes[i].parent == parent && strcmp(nodes[i].name, name) == 0) out[n++] = i;
    return n;
}
// @end

// @step fill
/* "PT1H2M3.5S" is 3723.5 seconds. Only hours, minutes and seconds are read. */
static double iso_seconds(const char *s) {
    if (strncmp(s, "PT", 2) != 0) return 0;
    double total = 0;
    char num[32] = "";
    for (const char *c = s + 2; *c; c++) {
        if (isdigit((unsigned char)*c) || *c == '.') { size_t l = strlen(num); if (l < 30) { num[l] = *c; num[l + 1] = 0; } }
        else { total += atof(num) * (*c == 'H' ? 3600 : *c == 'M' ? 60 : 1); num[0] = 0; }
    }
    return total;
}

static void replace(char *s, size_t cap, const char *token, const char *value) {
    char *at;
    while ((at = strstr(s, token))) {
        char tail[400];
        snprintf(tail, sizeof tail, "%s", at + strlen(token));
        snprintf(at, cap - (size_t)(at - s), "%s%s", value, tail);
    }
}

static void fill_template(const char *t, const char *id, long number, long long time, char *out, size_t cap) {
    char num[32], tm[32];
    snprintf(out, cap, "%s", t);
    snprintf(num, sizeof num, "%ld", number);
    snprintf(tm, sizeof tm, "%lld", time);
    replace(out, cap, "$RepresentationID$", id);
    replace(out, cap, "$Number$", num); // @note The three names a player swaps for real values. A real parser also handles widths such as $Number%05d$.
    replace(out, cap, "$Time$", tm);
}
// @end

/* resolve and scheme_end are the by-hand link joining from the HLS listing. */
static int scheme_end(const char *s) {
    if (!isalpha((unsigned char)s[0])) return -1;
    for (int i = 1; s[i]; i++) {
        if (s[i] == ':') return i;
        if (!isalnum((unsigned char)s[i]) && !strchr("+.-", s[i])) return -1;
    }
    return -1;
}

static void resolve(const char *base, const char *ref, char *out, size_t cap) {
    if (scheme_end(ref) >= 0) { snprintf(out, cap, "%s", ref); return; } // @note A link that starts with a scheme such as https: or skd: is already complete.
    int b = scheme_end(base);
    if (b < 0 || strncmp(base + b, "://", 3) != 0) { snprintf(out, cap, "%s", ref); return; }
    size_t host_end = (size_t)b + 3;
    host_end += strcspn(base + host_end, "/?#");
    if (ref[0] == '/' && ref[1] == '/') { snprintf(out, cap, "%.*s%s", b + 1, base, ref); return; }
    char path[200];
    size_t path_len = strcspn(base + host_end, "?#");
    if (path_len == 0) strcpy(path, "/");
    else { memcpy(path, base + host_end, path_len); path[path_len] = 0; }
    size_t cut = strcspn(ref, "?#");
    char merged[400];
    if (ref[0] == '/') snprintf(merged, sizeof merged, "%.*s", (int)cut, ref);
    else snprintf(merged, sizeof merged, "%.*s%.*s", (int)(strrchr(path, '/') - path + 1), path, (int)cut, ref); // @note A link without a leading slash starts from the folder of the playlist that holds it.
    char res[400] = "";
    char *p = merged + 1;
    for (;;) {
        size_t len = strcspn(p, "/");
        int last = p[len] == 0;
        if (len == 1 && p[0] == '.') { if (last) strcat(res, "/"); }
        else if (len == 2 && p[0] == '.' && p[1] == '.') { // @note Two dots mean go up one folder, but never above the root.
            char *slash = strrchr(res, '/');
            if (slash) *slash = 0;
            if (last) strcat(res, "/");
        } else { strcat(res, "/"); strncat(res, p, len); }
        if (last) break;
        p += len + 1;
    }
    snprintf(out, cap, "%.*s%s%s", (int)host_end, base, res, ref + cut);
}

// @step mpd
static void seg_url(const char *base, const char *media, const char *id, long number, long long time, char *out, size_t cap) {
    char filled[300];
    fill_template(media, id, number, time, filled, sizeof filled);
    resolve(base, filled, out, cap);
}

/* Parse the manifest and print what a player would learn from it. Returns -1 and sets err if it is not a manifest. */
static int read_mpd(const char *text, const char *base) {
    int root = -1, period[4], sets[8], reps[16], prot[8], tpls[2], timelines[2], ss[8];
    char tmp[300];
    if (parse_xml(text) < 0) return -1;
    for (int i = 0; i < node_count && root < 0; i++) if (strcmp(nodes[i].name, "MPD") == 0) root = i;
    if (root < 0) { snprintf(err, sizeof err, "not a manifest: no MPD element"); return -1; }
    if (kids(root, "Period", period, 4) == 0) { snprintf(err, sizeof err, "not a manifest: no Period element"); return -1; }
    xattr(nodes[root].raw, "mediaPresentationDuration", tmp, sizeof tmp);
    double duration = iso_seconds(tmp);
    xattr(nodes[root].raw, "type", tmp, sizeof tmp);
    printf("mpd %s %.3fs\n", tmp, duration);
    int nsets = kids(period[0], "AdaptationSet", sets, 8);
    for (int a = 0; a < nsets; a++) {
        char type[32], mime[32], scheme[100], value[16], kid[64];
        xattr(nodes[sets[a]].raw, "contentType", type, sizeof type);
        xattr(nodes[sets[a]].raw, "mimeType", mime, sizeof mime);
        printf("set %s %s\n", type, mime);
        int np = kids(sets[a], "ContentProtection", prot, 8);
        for (int c = 0; c < np; c++) {
            xattr(nodes[prot[c]].raw, "schemeIdUri", scheme, sizeof scheme);
            xattr(nodes[prot[c]].raw, "value", value, sizeof value);
            xattr(nodes[prot[c]].raw, "cenc:default_KID", kid, sizeof kid);
            char plain[64];
            int k = 0;
            for (char *q = kid; *q; q++) if (*q != '-') plain[k++] = *q;
            plain[k] = 0;
            if (strcmp(scheme, "urn:mpeg:dash:mp4protection:2011") == 0) printf("  protection scheme %s kid %s\n", value, plain);
            else printf("  protection system %s\n", scheme + 9);
        }
        int nr = kids(sets[a], "Representation", reps, 16);
        for (int r = 0; r < nr; r++) {
            const char *raw = nodes[reps[r]].raw;
            char id[16], bw[16], w[8], h[8], size[24] = "-";
            xattr(raw, "id", id, sizeof id);
            xattr(raw, "bandwidth", bw, sizeof bw);
            if (xattr(raw, "width", w, sizeof w)) { xattr(raw, "height", h, sizeof h); snprintf(size, sizeof size, "%sx%s", w, h); }
            int nt = kids(reps[r], "SegmentTemplate", tpls, 2);
            if (nt == 0) nt = kids(sets[a], "SegmentTemplate", tpls, 2); // @note A template may sit on the Representation or be shared by the whole AdaptationSet. The nearest one wins.
            long long times[64];
            int count = 0;
            char init[200] = "", first[200] = "", last[200] = "", media[200], init_tpl[200];
            if (nt > 0) {
                const char *t = nodes[tpls[0]].raw;
                xattr(t, "timescale", tmp, sizeof tmp);
                double timescale = tmp[0] ? atof(tmp) : 1;
                xattr(t, "startNumber", tmp, sizeof tmp);
                long start_number = tmp[0] ? atol(tmp) : 1;
                if (kids(tpls[0], "SegmentTimeline", timelines, 2) > 0) {
                    int ns = kids(timelines[0], "S", ss, 8);
                    long long next = 0;
                    for (int s = 0; s < ns; s++) {
                        char ts[24], ds[24], rs[24];
                        long long at = xattr(nodes[ss[s]].raw, "t", ts, sizeof ts) && ts[0] ? atoll(ts) : next;
                        xattr(nodes[ss[s]].raw, "d", ds, sizeof ds);
                        xattr(nodes[ss[s]].raw, "r", rs, sizeof rs);
                        for (long long k = 0; k <= atoll(rs) && count < 64; k++) { times[count++] = at; at += atoll(ds); } // @note r="7" means eight segments, not seven: the first plus seven repeats.
                        next = at;
                    }
                } else {
                    xattr(t, "duration", tmp, sizeof tmp);
                    long long d = atoll(tmp);
                    double want = duration * timescale / (double)d;
                    long long n = (long long)want + ((double)(long long)want < want); // @note With no timeline, every segment lasts exactly duration, so the count is the film length divided by it, rounded up.
                    for (long long k = 0; k < n && count < 64; k++) times[count++] = k * d;
                }
                xattr(t, "initialization", init_tpl, sizeof init_tpl);
                xattr(t, "media", media, sizeof media);
                fill_template(init_tpl, id, 0, 0, tmp, sizeof tmp);
                resolve(base, tmp, init, sizeof init);
                if (count > 0) {
                    seg_url(base, media, id, start_number, times[0], first, sizeof first);
                    seg_url(base, media, id, start_number + count - 1, times[count - 1], last, sizeof last);
                }
            }
            printf("  rep %s %ld %s segments %d\n", id, atol(bw), size, count);
            printf("    init %s\n    first %s\n    last %s\n", init, first, last);
        }
    }
    return 0;
}
// @end

int main(void) {
    read_mpd(MPD, MPD_URL);
    const char *names[] = {"empty", "not xml"};
    const char *texts[] = {"", "hello"};
    for (int i = 0; i < 2; i++) {
        if (read_mpd(texts[i], MPD_URL) < 0) printf("%s: error %s\n", names[i], err);
        else printf("%s: ok\n", names[i]);
    }
    return 0;
}
