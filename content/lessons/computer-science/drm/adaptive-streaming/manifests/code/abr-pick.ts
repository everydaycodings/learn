// Choose a rendition for each segment from the speed the last download saw and how much video is buffered, and replay a drop in speed.
// Run with: node abr-pick.ts
const LADDER = [400000, 800000, 2800000, 5000000] // BANDWIDTH of the four renditions, bits per second
const TRACE = [6000000, 6000000, 6000000, 1200000, 1200000, 1200000, 5000000, 6000000] // speed while each of 8 segments downloads
const SEGMENT_SECONDS = 6
const MAX_BUFFER = 30
const LOW_BUFFER = 8

// @step pick
function pick(throughput: number, buffer: number, margin: number, bufferRule: boolean): number {
  if (bufferRule && buffer < LOW_BUFFER) return 0 // @note Little video left: take the smallest files so the buffer can refill, whatever the speed estimate says.
  let best = 0
  LADDER.forEach((bandwidth, rung) => { if (bandwidth <= throughput * margin) best = rung }) // @note The highest rung whose bitrate fits under the measured speed times the margin. A margin of 0.8 keeps 20 percent in reserve.
  return best
}
// @end

// @step simulate
function simulate(margin: number, bufferRule: boolean): string {
  let buffer = 0, estimate = 0, stall = 0, switches = 0
  const rungs: number[] = []
  TRACE.forEach((speed, i) => {
    const rung = i === 0 ? 0 : pick(estimate, buffer, margin, bufferRule) // @note Nothing has been measured yet, so the first segment is always the smallest.
    const seconds = (LADDER[rung] * SEGMENT_SECONDS) / speed // @note Time to download this segment: its bits divided by the speed during the download.
    if (i > 0) {
      if (seconds > buffer) { stall += seconds - buffer; buffer = 0 } // @note Playback ate the whole buffer before the segment arrived: the picture freezes for the difference.
      else buffer -= seconds
    }
    buffer = Math.min(buffer + SEGMENT_SECONDS, MAX_BUFFER)
    estimate = speed
    if (i > 0 && rung !== rungs[i - 1]) switches++
    rungs.push(rung)
  })
  return `picks ${rungs.join("")} stall ${stall.toFixed(1)}s switches ${switches}`
}
// @end

for (const [throughput, buffer] of [[6000000, 20], [6000000, 7], [1200000, 20], [1200000, 3], [300000, 20]]) console.log(`throughput ${throughput} buffer ${buffer} -> ${LADDER[pick(throughput, buffer, 0.8, true)]}`)
console.log(`naive: ${simulate(1, false)}`)
console.log(`careful: ${simulate(0.8, true)}`)
