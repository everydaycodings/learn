/* Read an HLS playlist: attribute lists with quoted commas, relative links, a master playlist and a media playlist, and bad input. */
/* Run with: gcc hls-parse.c -o hls-parse && ./hls-parse */
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char *MASTER =
    "#EXTM3U\n"
    "#EXT-X-VERSION:7\n"
    "#EXT-X-INDEPENDENT-SEGMENTS\n"
    "#EXT-X-SESSION-KEY:METHOD=SAMPLE-AES,URI=\"skd://7c745cac571cf7d74128e25c83c9a84e\",KEYFORMAT=\"com.apple.streamingkeydelivery\",KEYFORMATVERSIONS=\"1\"\n"
    "#EXT-X-STREAM-INF:BANDWIDTH=400000,AVERAGE-BANDWIDTH=330000,RESOLUTION=426x240,CODECS=\"avc1.42c01e,mp4a.40.2\",FRAME-RATE=24.000\n"
    "v240/index.m3u8\n"
    "#EXT-X-STREAM-INF:BANDWIDTH=800000,AVERAGE-BANDWIDTH=700000,RESOLUTION=640x360,CODECS=\"avc1.4d401e,mp4a.40.2\",FRAME-RATE=24.000\n"
    "v360/index.m3u8\n"
    "#EXT-X-STREAM-INF:BANDWIDTH=2800000,AVERAGE-BANDWIDTH=2400000,RESOLUTION=1280x720,CODECS=\"avc1.64001f,mp4a.40.2\",FRAME-RATE=24.000\n"
    "v720/index.m3u8\n"
    "#EXT-X-STREAM-INF:BANDWIDTH=5000000,AVERAGE-BANDWIDTH=4300000,RESOLUTION=1920x1080,CODECS=\"avc1.640028,mp4a.40.2\",FRAME-RATE=24.000\n"
    "v1080/index.m3u8\n";
static const char *MEDIA =
    "#EXTM3U\n"
    "#EXT-X-VERSION:7\n"
    "#EXT-X-TARGETDURATION:6\n"
    "#EXT-X-MEDIA-SEQUENCE:0\n"
    "#EXT-X-PLAYLIST-TYPE:VOD\n"
    "#EXT-X-KEY:METHOD=SAMPLE-AES,URI=\"skd://7c745cac571cf7d74128e25c83c9a84e\",KEYFORMAT=\"com.apple.streamingkeydelivery\",KEYFORMATVERSIONS=\"1\"\n"
    "#EXT-X-MAP:URI=\"init.mp4\"\n"
    "#EXTINF:6.000,\n"
    "seg_0.m4s\n"
    "#EXTINF:6.000,\n"
    "seg_1.m4s\n"
    "#EXTINF:6.000,\n"
    "seg_2.m4s\n"
    "#EXTINF:6.000,\n"
    "seg_3.m4s\n"
    "#EXTINF:6.000,\n"
    "seg_4.m4s\n"
    "#EXTINF:6.000,\n"
    "seg_5.m4s\n"
    "#EXTINF:6.000,\n"
    "seg_6.m4s\n"
    "#EXTINF:6.000,\n"
    "seg_7.m4s\n"
    "#EXT-X-ENDLIST\n";
static const char *LIVE =
    "#EXTM3U\n"
    "#EXT-X-VERSION:7\n"
    "#EXT-X-TARGETDURATION:6\n"
    "#EXT-X-MEDIA-SEQUENCE:1200\n"
    "#EXT-X-MAP:URI=\"init.mp4\"\n"
    "#EXTINF:6.000,\n"
    "seg_1200.m4s\n"
    "#EXTINF:6.000,\n"
    "seg_1201.m4s\n"
    "#EXTINF:6.000,\n"
    "seg_1202.m4s\n";

#define MASTER_URL "https://cdn.example.com/lighthouse/hls/master.m3u8"
#define MEDIA_URL "https://cdn.example.com/lighthouse/hls/v720/index.m3u8"

static char err[128]; /* the reason the last parse failed */

// @step attrs
/* Copy the value of one attribute of a list like A=1,B="x,y" into out. Returns 1 if the name was there. */
static int attr(const char *list, const char *name, char *out, size_t cap) {
    size_t n = strlen(list), nl = strlen(name), i = 0;
    out[0] = 0;
    while (i < n) {
        const char *eq = strchr(list + i, '=');
        if (!eq) break;
        size_t e = (size_t)(eq - list);
        int quoted = list[e + 1] == '"';
        size_t start = e + (quoted ? 2 : 1);
        const char *stop = strchr(list + start, quoted ? '"' : ','); // @note A quoted value runs to its closing quote, so a comma inside it, as in CODECS="avc1.42c01e,mp4a.40.2", does not end it.
        size_t end = stop ? (size_t)(stop - list) : n;
        if (e - i == nl && strncmp(list + i, name, nl) == 0) {
            size_t len = end - start;
            if (len >= cap) len = cap - 1;
            memcpy(out, list + start, len);
            out[len] = 0;
            return 1;
        }
        i = end + (quoted ? 2 : 1);
    }
    return 0;
}
// @end

// @step resolve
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
// @end

// @step master
/* Read the next line into line, trimmed. Returns 0 at the end of the text. */
static int next_line(const char **p, char *line, size_t cap) {
    if (!**p) return 0;
    size_t len = strcspn(*p, "\n"), s = 0;
    const char *from = *p;
    *p += len + (from[len] == '\n');
    while (len > 0 && isspace((unsigned char)from[len - 1])) len--;
    while (s < len && isspace((unsigned char)from[s])) s++;
    len -= s;
    if (len >= cap) len = cap - 1;
    memcpy(line, from + s, len);
    line[len] = 0;
    return 1;
}

static int open_playlist(const char *text, const char **p) {
    char line[600];
    *p = text;
    if (!next_line(p, line, sizeof line) || strcmp(line, "#EXTM3U") != 0) { // @note Every playlist must start with #EXTM3U. An empty file or a web page fails here.
        snprintf(err, sizeof err, "not a playlist: the first line is not #EXTM3U");
        return -1;
    }
    return 0;
}

typedef struct { long bandwidth; char resolution[16], codecs[64], uri[200]; } Variant;

static int parse_master(const char *text, const char *base, Variant *v, int *n, char *key) {
    const char *p;
    char line[600], pending[600], tmp[32];
    int have = 0;
    *n = 0;
    key[0] = 0;
    if (open_playlist(text, &p) < 0) return -1;
    while (next_line(&p, line, sizeof line)) {
        if (!line[0]) continue;
        if (strncmp(line, "#EXT-X-STREAM-INF:", 18) == 0) { strcpy(pending, line + 18); have = 1; }
        else if (strncmp(line, "#EXT-X-SESSION-KEY:", 19) == 0) strcpy(key, line + 19);
        else if (line[0] != '#' && have) { // @note The line after a STREAM-INF tag is the address of that rendition's own playlist.
            if (!attr(pending, "BANDWIDTH", tmp, sizeof tmp) || !tmp[0]) { snprintf(err, sizeof err, "EXT-X-STREAM-INF without BANDWIDTH"); return -1; }
            v[*n].bandwidth = atol(tmp);
            attr(pending, "RESOLUTION", v[*n].resolution, sizeof v[*n].resolution);
            attr(pending, "CODECS", v[*n].codecs, sizeof v[*n].codecs);
            resolve(base, line, v[*n].uri, sizeof v[*n].uri);
            (*n)++;
            have = 0;
        }
    }
    return 0;
}
// @end

// @step media
typedef struct { int seq; double duration; char uri[200]; } Segment;
typedef struct { int target, sequence, ended, count; char init[200]; Segment seg[16]; } Media;

static int parse_media(const char *text, const char *base, Media *m) {
    const char *p;
    char line[600], tmp[200];
    double duration = -1;
    memset(m, 0, sizeof *m);
    if (open_playlist(text, &p) < 0) return -1;
    while (next_line(&p, line, sizeof line)) {
        if (!line[0]) continue;
        if (strncmp(line, "#EXT-X-TARGETDURATION:", 22) == 0) m->target = atoi(line + 22);
        else if (strncmp(line, "#EXT-X-MEDIA-SEQUENCE:", 22) == 0) m->sequence = atoi(line + 22);
        else if (strncmp(line, "#EXT-X-MAP:", 11) == 0) { // @note For fragmented MP4 the map line names the init segment (ftyp and moov) that comes before every media segment.
            attr(line + 11, "URI", tmp, sizeof tmp);
            resolve(base, tmp, m->init, sizeof m->init);
        }
        else if (strncmp(line, "#EXTINF:", 8) == 0) duration = strtod(line + 8, NULL);
        else if (strcmp(line, "#EXT-X-ENDLIST") == 0) m->ended = 1; // @note No end tag means the stream is live: more segments will appear and the player must reload the playlist.
        else if (line[0] != '#' && duration >= 0 && m->count < 16) {
            Segment *s = &m->seg[m->count];
            s->seq = m->sequence + m->count; // @note A segment's number is the playlist's media sequence plus its place in the list.
            s->duration = duration;
            resolve(base, line, s->uri, sizeof s->uri);
            m->count++;
            duration = -1;
        }
    }
    if (m->target == 0) { snprintf(err, sizeof err, "media playlist without EXT-X-TARGETDURATION"); return -1; }
    return 0;
}
// @end

int main(void) {
    Variant v[8];
    Media m, live;
    int n;
    char key[600], tmp[200];
    parse_master(MASTER, MASTER_URL, v, &n, key);
    printf("variants %d\n", n);
    for (int i = 0; i < n; i++) printf("  %ld %s %s %s\n", v[i].bandwidth, v[i].resolution, v[i].codecs, v[i].uri);
    printf("session key: ");
    attr(key, "METHOD", tmp, sizeof tmp); printf("%s ", tmp);
    attr(key, "URI", tmp, sizeof tmp); printf("%s ", tmp);
    if (!attr(key, "KEYFORMAT", tmp, sizeof tmp)) strcpy(tmp, "identity");
    printf("%s\n", tmp);
    parse_media(MEDIA, MEDIA_URL, &m);
    double total = 0;
    for (int i = 0; i < m.count; i++) total += m.seg[i].duration;
    printf("media: target %d sequence %d %s segments %d total %.3fs\n", m.target, m.sequence, m.ended ? "vod" : "live", m.count, total);
    printf("init %s\n", m.init);
    printf("seg %d %.3f %s\n", m.seg[0].seq, m.seg[0].duration, m.seg[0].uri);
    printf("seg %d %.3f %s\n", m.seg[m.count - 1].seq, m.seg[m.count - 1].duration, m.seg[m.count - 1].uri);
    parse_media(LIVE, MEDIA_URL, &live);
    printf("live: sequence %d to %d %s\n", live.sequence, live.seg[live.count - 1].seq, live.ended ? "vod" : "live");
    const char *names[] = {"empty", "no tag", "no bandwidth"};
    const char *texts[] = {"", "#EXT-X-VERSION:7\nseg.m4s\n", "#EXTM3U\n#EXT-X-STREAM-INF:CODECS=\"avc1.42c01e,mp4a.40.2\"\nv.m3u8\n"};
    for (int i = 0; i < 3; i++) {
        if (parse_master(texts[i], MASTER_URL, v, &n, key) < 0) printf("%s: error %s\n", names[i], err);
        else printf("%s: ok\n", names[i]);
    }
    return 0;
}
