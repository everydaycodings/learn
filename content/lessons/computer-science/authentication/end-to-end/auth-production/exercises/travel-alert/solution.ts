// Impossible travel: two sign-ins `km` kilometres apart and `minutes` minutes apart. True when it is over 500 km and faster than 900 km/h.
function impossible(km: number, minutes: number): boolean {
  const hours = Math.max(minutes, 1) / 60
  return km > 500 && km / hours > 900
}
