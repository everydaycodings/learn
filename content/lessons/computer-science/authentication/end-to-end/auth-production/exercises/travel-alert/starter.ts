// Impossible travel: two sign-ins `km` kilometres apart and `minutes` minutes apart. True when it is over 500 km and faster than 900 km/h.
function impossible(km: number, minutes: number): boolean {
  return km / (minutes / 60) > 900 // not finished: short distances, and zero minutes
}
