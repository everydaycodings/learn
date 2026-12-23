// Walk the boxes of a tiny fragmented MP4, read one fragment, and find where each sample lies. Standard library only.
// The file is a toy: the boxes a player reads for three frames of "Lighthouse", written as hex (257 bytes).
#include <stdint.h>
#include <stdio.h>
#include <string.h>

static const char *HEX = "000000146674797069736f350000000069736f35000000506d6f6f76000000487472616b00000018746b686400000003000000000000000000000001000000286d646961000000206d64686400000000000000000000000000015f900000000055c400000000000c6672656570616421000000686d6f6f66000000106d666864000000000000000400000050747261660000001474666864000200080000000100000bb80000001474666474010000000000000000083d60000000207472756e0000020100000003000000700000000a0000000b0000000c000000296d646174493a6c616d702d6f6666503a6265616d2d6c656674503a6265616d2d7269676874";
static const char *CONTAINERS[] = {"moov", "trak", "mdia", "moof", "traf"};
static uint8_t file[512];
static size_t file_len;

typedef struct { char kind[5]; size_t size, header; } Box;
typedef struct { Box box; size_t at; int ok; } Found;

static uint64_t u32(const uint8_t *d, size_t len, size_t o) {
    if (o + 4 > len) return 0;
    return ((uint64_t)d[o] << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3];
}

static int is_container(const char *kind) {
    for (size_t i = 0; i < 5; i++) if (strcmp(kind, CONTAINERS[i]) == 0) return 1;
    return 0;
}

// @step header
// Read one box header at pos, inside a parent that ends at end. Returns NULL and fills the box, or returns the reason it cannot be right.
static const char *read_box(const uint8_t *d, size_t len, size_t pos, size_t end, Box *b) {
    if (end - pos < 8) return "header cut short"; // @note A header is 8 bytes, so fewer left than that cannot hold one.
    uint64_t size = u32(d, len, pos);
    size_t header = 8;
    if (size == 1) { // @note A size of 1 is a flag: the real size is a 64-bit number in the 8 bytes after the type.
        if (end - pos < 16) return "header cut short";
        size = (u32(d, len, pos + 8) << 32) | u32(d, len, pos + 12);
        header = 16;
    } else if (size == 0) {
        size = end - pos; // @note A size of 0 means the box runs to the end of its parent.
    }
    if (size < header) return "size below the header"; // @note A box is at least as big as its own header. Without this check a size of 0 or 4 would make the walk stand still.
    if (size > end - pos) return "size past the end"; // @note The size comes from the file, so it can lie. Never read past the parent.
    memcpy(b->kind, d + pos + 4, 4);
    b->kind[4] = 0;
    b->size = (size_t)size;
    b->header = header;
    return NULL;
}
// @end

// @step walk
// Print every box under start..end, indented by depth. Returns the reason it stopped, or NULL, and adds to *seen.
static const char *walk(const uint8_t *d, size_t len, size_t start, size_t end, int depth, int show, int *seen) {
    if (depth > 8) return "nested too deep"; // @note Real files nest about 6 deep. A cap keeps a hostile file from recursing forever.
    size_t pos = start;
    while (pos < end) {
        Box b;
        const char *why = read_box(d, len, pos, end, &b);
        if (why) return why;
        (*seen)++;
        if (show) printf("%*s%s %zu at %zu\n", depth * 2, "", b.kind, b.size, pos);
        if (is_container(b.kind)) { // @note A container holds only other boxes, so look inside. Any other type, known or not, is skipped by its size.
            why = walk(d, len, pos + b.header, pos + b.size, depth + 1, show, seen);
            if (why) return why;
        }
        pos += b.size; // @note Every box is at least 8 bytes, so pos always moves forward and the loop must end.
    }
    return NULL;
}
// @end

// @step timescale
// Find the first box of this type, looking inside containers.
static Found find(const uint8_t *d, size_t len, const char *kind, size_t start, size_t end) {
    Found none = {{"", 0, 0}, 0, 0};
    size_t pos = start;
    while (pos < end) {
        Box b;
        if (read_box(d, len, pos, end, &b)) return none;
        if (strcmp(b.kind, kind) == 0) return (Found){b, pos, 1};
        if (is_container(b.kind)) {
            Found hit = find(d, len, kind, pos + b.header, pos + b.size);
            if (hit.ok) return hit;
        }
        pos += b.size;
    }
    return none;
}

// The media header says how many ticks make one second.
static uint64_t timescale(const uint8_t *d, size_t len) {
    Found h = find(d, len, "mdhd", 0, len);
    if (!h.ok || h.box.size < 32 || d[h.at + 8] != 0) return 0; // @note Version 1 has 8-byte times and a different layout, so this reader only takes version 0 and 32 bytes.
    return u32(d, len, h.at + 8 + 4 + 8); // @note After the header: version and flags (4), created (4), modified (4), then the timescale.
}
// @end

static Found inside(const uint8_t *d, size_t len, const char *kind, Found parent) {
    if (!parent.ok) return parent;
    return find(d, len, kind, parent.at + 8, parent.at + parent.box.size);
}

// Read the fragment and print where each sample lies. Returns the reason it gave up, or NULL.
static const char *samples(const uint8_t *d, size_t len, int show) {
    uint64_t rate = timescale(d, len);
    Found moof = find(d, len, "moof", 0, len);
    Found traf = inside(d, len, "traf", moof);
    Found mfhd = inside(d, len, "mfhd", moof), tfhd = inside(d, len, "tfhd", traf);
    Found tfdt = inside(d, len, "tfdt", traf), trun = inside(d, len, "trun", traf);
    if (!rate || !moof.ok || !mfhd.ok || !tfhd.ok || !tfdt.ok || !trun.ok) return "a box is missing";
    if (mfhd.box.size < 16 || tfhd.box.size < 16 || tfdt.box.size < 20 || trun.box.size < 16 || d[tfdt.at + 8] != 1) return "a box is too short";
    size_t tfhd_end = tfhd.at + tfhd.box.size, trun_end = trun.at + trun.box.size;
    // @step fragment
    uint64_t sequence = u32(d, len, mfhd.at + 12); // @note mfhd: version and flags, then the fragment's sequence number.
    uint64_t h_flags = u32(d, len, tfhd.at + 8) & 0xffffff;
    uint64_t track = u32(d, len, tfhd.at + 12);
    size_t p = tfhd.at + 16;
    if (h_flags & 0x1) p += 8; // @note The tfhd flags say which optional fields are present. Each one that is switched on takes its bytes, in this order.
    if (h_flags & 0x2) p += 4;
    if ((h_flags & 0x8) && p + 4 > tfhd_end) return "a box is too short";
    uint64_t default_duration = (h_flags & 0x8) ? u32(d, len, p) : 0;
    uint64_t start = (u32(d, len, tfdt.at + 12) << 32) | u32(d, len, tfdt.at + 16); // @note tfdt version 1: the decode time of the first sample, as a 64-bit number of ticks.
    if (show) printf("fragment %llu, track %llu, first sample at %llu ticks\n", (unsigned long long)sequence, (unsigned long long)track, (unsigned long long)start);
    // @end
    // @step trun
    uint64_t t_flags = u32(d, len, trun.at + 8) & 0xffffff;
    uint64_t count = u32(d, len, trun.at + 12);
    size_t q = trun.at + 16;
    if (q + 4 * (t_flags & 1) + 4 * ((t_flags >> 2) & 1) > trun_end) return "a box is too short";
    int64_t data_offset = 0;
    if (t_flags & 0x1) {
        data_offset = (int32_t)(uint32_t)u32(d, len, q); // @note A signed number of bytes, counted from the start of the moof (when the tfhd says default-base-is-moof).
        q += 4;
    }
    if (t_flags & 0x4) q += 4;
    uint64_t entry = 4 * (((t_flags & 0x100) != 0) + ((t_flags & 0x200) != 0) + ((t_flags & 0x400) != 0) + ((t_flags & 0x800) != 0));
    if (count * entry > trun_end - q) return "sample count too large"; // @note Check the count against the bytes that exist before looping on it.
    if (count > 64) return "sample count too large"; // this toy keeps its sizes in a small array
    // @end
    // @step locate
    uint64_t sizes[64], durations[64], total = 0;
    for (uint64_t i = 0; i < count; i++) {
        uint64_t duration = default_duration, size = 0;
        if (t_flags & 0x100) { duration = u32(d, len, q); q += 4; }
        if (t_flags & 0x200) { size = u32(d, len, q); q += 4; }
        if (t_flags & 0x400) q += 4;
        if (t_flags & 0x800) q += 4;
        sizes[i] = size;
        durations[i] = duration;
        total += size;
    }
    int64_t offset = (int64_t)moof.at + data_offset; // @note The first sample starts data_offset bytes after the start of the moof, and each next one follows the one before.
    if (offset < 0 || (uint64_t)offset + total > len) return "data offset outside the file";
    uint64_t ticks = start;
    for (uint64_t i = 0; i < count; i++) {
        if (show) printf("sample %llu: %llu bytes at %lld, starts %.1f ms: %.*s\n", (unsigned long long)i, (unsigned long long)sizes[i], (long long)offset, (double)ticks * 1000.0 / (double)rate, (int)sizes[i], d + offset);
        offset += (int64_t)sizes[i];
        ticks += durations[i];
    }
    if (show) printf("fragment length: %.1f ms\n", (double)(ticks - start) * 1000.0 / (double)rate);
    return NULL;
    // @end
}

// @step refuse
static void set32(uint8_t *d, size_t at, uint32_t v) {
    d[at] = v >> 24; d[at + 1] = v >> 16; d[at + 2] = v >> 8; d[at + 3] = v;
}

// The same readers on damaged copies. Each says why it stopped, and how many boxes it had read by then.
static void refuse(void) {
    const char *names[] = {"unchanged", "ftyp size set to 4", "ftyp size set to 0", "moov size set to 16 million", "file cut after 21 bytes", "sample count set to 4 billion", "data offset set to 5000"};
    printf("damaged copies\n");
    for (int c = 0; c < 7; c++) {
        uint8_t d[512];
        size_t len = file_len;
        memcpy(d, file, len);
        if (c == 1) set32(d, 0, 4);
        if (c == 2) set32(d, 0, 0);
        if (c == 3) set32(d, 20, 16000000);
        if (c == 4) len = 21;
        if (c == 5) set32(d, 196, 0xffffffff);
        if (c == 6) set32(d, 200, 5000);
        int seen = 0;
        const char *why = walk(d, len, 0, len, 0, 0, &seen);
        if (!why) why = samples(d, len, 0);
        printf("  %-30s: %s (boxes seen: %d)\n", names[c], why ? why : "ok", seen);
    }
}
// @end

int main(void) {
    file_len = strlen(HEX) / 2;
    for (size_t i = 0; i < file_len; i++) {
        unsigned v;
        sscanf(HEX + 2 * i, "%2x", &v);
        file[i] = (uint8_t)v;
    }
    Box first;
    read_box(file, file_len, 0, file_len, &first);
    printf("first header: %s, size %zu, header %zu bytes\n", first.kind, first.size, first.header);
    printf("boxes\n");
    int seen = 0;
    walk(file, file_len, 0, file_len, 0, 1, &seen);
    printf("timescale: %llu ticks per second\n", (unsigned long long)timescale(file, file_len));
    samples(file, file_len, 1);
    refuse();
    return 0;
}
