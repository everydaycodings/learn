// Choose a rendition for each segment from the speed the last download saw and how much video is buffered, and replay a drop in speed.
// Standard library only. Run with: go run abr-pick.go
package main

import "fmt"

var ladder = []float64{400000, 800000, 2800000, 5000000}                                      // BANDWIDTH of the four renditions, bits per second
var trace = []float64{6000000, 6000000, 6000000, 1200000, 1200000, 1200000, 5000000, 6000000} // speed while each of 8 segments downloads

const (
	segmentSeconds = 6.0
	maxBuffer      = 30.0
	lowBuffer      = 8.0
)

// @step pick
func pick(throughput, buffer, margin float64, bufferRule bool) int {
	if bufferRule && buffer < lowBuffer {
		return 0 // @note Little video left: take the smallest files so the buffer can refill, whatever the speed estimate says.
	}
	best := 0
	for rung, bandwidth := range ladder {
		if bandwidth <= throughput*margin { // @note The highest rung whose bitrate fits under the measured speed times the margin. A margin of 0.8 keeps 20 percent in reserve.
			best = rung
		}
	}
	return best
}

// @end

// @step simulate
func simulate(margin float64, bufferRule bool) string {
	buffer, estimate, stall, switches := 0.0, 0.0, 0.0, 0
	rungs := ""
	last := 0
	for i, speed := range trace {
		rung := 0 // @note Nothing has been measured yet, so the first segment is always the smallest.
		if i > 0 {
			rung = pick(estimate, buffer, margin, bufferRule)
		}
		seconds := ladder[rung] * segmentSeconds / speed // @note Time to download this segment: its bits divided by the speed during the download.
		if i > 0 {
			if seconds > buffer { // @note Playback ate the whole buffer before the segment arrived: the picture freezes for the difference.
				stall += seconds - buffer
				buffer = 0
			} else {
				buffer -= seconds
			}
			if rung != last {
				switches++
			}
		}
		buffer = min(buffer+segmentSeconds, maxBuffer)
		estimate = speed
		last = rung
		rungs += fmt.Sprint(rung)
	}
	return fmt.Sprintf("picks %s stall %.1fs switches %d", rungs, stall, switches)
}

// @end

func main() {
	for _, c := range [][2]float64{{6000000, 20}, {6000000, 7}, {1200000, 20}, {1200000, 3}, {300000, 20}} {
		fmt.Printf("throughput %d buffer %d -> %d\n", int(c[0]), int(c[1]), int(ladder[pick(c[0], c[1], 0.8, true)]))
	}
	fmt.Println("naive:", simulate(1, false))
	fmt.Println("careful:", simulate(0.8, true))
}
