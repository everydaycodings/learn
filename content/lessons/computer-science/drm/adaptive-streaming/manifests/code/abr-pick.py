# Choose a rendition for each segment from the speed the last download saw and how much video is buffered, and replay a drop in speed.
# Run with: python3 abr-pick.py
LADDER = [400000, 800000, 2800000, 5000000]  # BANDWIDTH of the four renditions, bits per second
TRACE = [6000000, 6000000, 6000000, 1200000, 1200000, 1200000, 5000000, 6000000]  # speed while each of 8 segments downloads
SEGMENT_SECONDS = 6
MAX_BUFFER = 30
LOW_BUFFER = 8


# @step pick
def pick(throughput, buffer, margin, buffer_rule):
    if buffer_rule and buffer < LOW_BUFFER:
        return 0  # @note Little video left: take the smallest files so the buffer can refill, whatever the speed estimate says.
    best = 0
    for rung, bandwidth in enumerate(LADDER):
        if bandwidth <= throughput * margin:  # @note The highest rung whose bitrate fits under the measured speed times the margin. A margin of 0.8 keeps 20 percent in reserve.
            best = rung
    return best
# @end


# @step simulate
def simulate(margin, buffer_rule):
    buffer, estimate, stall, switches, rungs = 0.0, 0, 0.0, 0, []
    for i, speed in enumerate(TRACE):
        rung = 0 if i == 0 else pick(estimate, buffer, margin, buffer_rule)  # @note Nothing has been measured yet, so the first segment is always the smallest.
        seconds = LADDER[rung] * SEGMENT_SECONDS / speed  # @note Time to download this segment: its bits divided by the speed during the download.
        if i > 0:
            if seconds > buffer:  # @note Playback ate the whole buffer before the segment arrived: the picture freezes for the difference.
                stall += seconds - buffer
                buffer = 0.0
            else:
                buffer -= seconds
        buffer = min(buffer + SEGMENT_SECONDS, MAX_BUFFER)
        estimate = speed
        if i > 0 and rung != rungs[-1]:
            switches += 1
        rungs.append(rung)
    return f"picks {''.join(map(str, rungs))} stall {stall:.1f}s switches {switches}"
# @end


for throughput, buffer in [(6000000, 20), (6000000, 7), (1200000, 20), (1200000, 3), (300000, 20)]:
    print(f"throughput {throughput} buffer {buffer} -> {LADDER[pick(throughput, buffer, 0.8, True)]}")
print(f"naive: {simulate(1, False)}")
print(f"careful: {simulate(0.8, True)}")
