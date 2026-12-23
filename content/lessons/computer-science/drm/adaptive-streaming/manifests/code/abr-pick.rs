// Choose a rendition for each segment from the speed the last download saw and how much video is buffered, and replay a drop in speed.
// No crates. Run with: rustc abr-pick.rs && ./abr-pick
const LADDER: [f64; 4] = [400000.0, 800000.0, 2800000.0, 5000000.0]; // BANDWIDTH of the four renditions, bits per second
const TRACE: [f64; 8] = [6000000.0, 6000000.0, 6000000.0, 1200000.0, 1200000.0, 1200000.0, 5000000.0, 6000000.0]; // speed while each of 8 segments downloads
const SEGMENT_SECONDS: f64 = 6.0;
const MAX_BUFFER: f64 = 30.0;
const LOW_BUFFER: f64 = 8.0;

// @step pick
fn pick(throughput: f64, buffer: f64, margin: f64, buffer_rule: bool) -> usize {
    if buffer_rule && buffer < LOW_BUFFER {
        return 0; // @note Little video left: take the smallest files so the buffer can refill, whatever the speed estimate says.
    }
    let mut best = 0;
    for (rung, bandwidth) in LADDER.iter().enumerate() {
        if *bandwidth <= throughput * margin { // @note The highest rung whose bitrate fits under the measured speed times the margin. A margin of 0.8 keeps 20 percent in reserve.
            best = rung;
        }
    }
    best
}
// @end

// @step simulate
fn simulate(margin: f64, buffer_rule: bool) -> String {
    let (mut buffer, mut estimate, mut stall, mut switches, mut last) = (0.0_f64, 0.0, 0.0, 0, 0);
    let mut rungs = String::new();
    for (i, speed) in TRACE.iter().enumerate() {
        let rung = if i == 0 { 0 } else { pick(estimate, buffer, margin, buffer_rule) }; // @note Nothing has been measured yet, so the first segment is always the smallest.
        let seconds = LADDER[rung] * SEGMENT_SECONDS / speed; // @note Time to download this segment: its bits divided by the speed during the download.
        if i > 0 {
            if seconds > buffer { // @note Playback ate the whole buffer before the segment arrived: the picture freezes for the difference.
                stall += seconds - buffer;
                buffer = 0.0;
            } else {
                buffer -= seconds;
            }
            if rung != last {
                switches += 1;
            }
        }
        buffer = (buffer + SEGMENT_SECONDS).min(MAX_BUFFER);
        estimate = *speed;
        last = rung;
        rungs.push_str(&rung.to_string());
    }
    format!("picks {} stall {:.1}s switches {}", rungs, stall, switches)
}
// @end

fn main() {
    for (throughput, buffer) in [(6000000.0, 20.0), (6000000.0, 7.0), (1200000.0, 20.0), (1200000.0, 3.0), (300000.0, 20.0)] {
        println!("throughput {} buffer {} -> {}", throughput, buffer, LADDER[pick(throughput, buffer, 0.8, true)]);
    }
    println!("naive: {}", simulate(1.0, false));
    println!("careful: {}", simulate(0.8, true));
}
