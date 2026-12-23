/* Choose a rendition for each segment from the speed the last download saw and how much video is buffered, and replay a drop in speed. */
/* Run with: gcc abr-pick.c -o abr-pick && ./abr-pick */
#include <stdio.h>

static const double LADDER[4] = {400000, 800000, 2800000, 5000000}; /* BANDWIDTH of the four renditions, bits per second */
static const double TRACE[8] = {6000000, 6000000, 6000000, 1200000, 1200000, 1200000, 5000000, 6000000}; /* speed while each of 8 segments downloads */
#define SEGMENT_SECONDS 6.0
#define MAX_BUFFER 30.0
#define LOW_BUFFER 8.0

// @step pick
static int pick(double throughput, double buffer, double margin, int buffer_rule) {
    if (buffer_rule && buffer < LOW_BUFFER) return 0; // @note Little video left: take the smallest files so the buffer can refill, whatever the speed estimate says.
    int best = 0;
    for (int rung = 0; rung < 4; rung++)
        if (LADDER[rung] <= throughput * margin) best = rung; // @note The highest rung whose bitrate fits under the measured speed times the margin. A margin of 0.8 keeps 20 percent in reserve.
    return best;
}
// @end

// @step simulate
static void simulate(const char *name, double margin, int buffer_rule) {
    double buffer = 0, estimate = 0, stall = 0;
    int switches = 0, last = 0;
    char rungs[9] = "";
    for (int i = 0; i < 8; i++) {
        int rung = i == 0 ? 0 : pick(estimate, buffer, margin, buffer_rule); // @note Nothing has been measured yet, so the first segment is always the smallest.
        double seconds = LADDER[rung] * SEGMENT_SECONDS / TRACE[i]; // @note Time to download this segment: its bits divided by the speed during the download.
        if (i > 0) {
            if (seconds > buffer) { stall += seconds - buffer; buffer = 0; } // @note Playback ate the whole buffer before the segment arrived: the picture freezes for the difference.
            else buffer -= seconds;
            if (rung != last) switches++;
        }
        buffer += SEGMENT_SECONDS;
        if (buffer > MAX_BUFFER) buffer = MAX_BUFFER;
        estimate = TRACE[i];
        last = rung;
        rungs[i] = (char)('0' + rung);
    }
    rungs[8] = 0;
    printf("%s: picks %s stall %.1fs switches %d\n", name, rungs, stall, switches);
}
// @end

int main(void) {
    double cases[5][2] = {{6000000, 20}, {6000000, 7}, {1200000, 20}, {1200000, 3}, {300000, 20}};
    for (int i = 0; i < 5; i++)
        printf("throughput %.0f buffer %.0f -> %.0f\n", cases[i][0], cases[i][1], LADDER[pick(cases[i][0], cases[i][1], 0.8, 1)]);
    simulate("naive", 1, 0);
    simulate("careful", 0.8, 1);
    return 0;
}
