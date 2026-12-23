// Return true while the license is still running. The end day itself is the last day it plays.
function canPlay(endDay: number, today: number): boolean {
  return today <= endDay
}
