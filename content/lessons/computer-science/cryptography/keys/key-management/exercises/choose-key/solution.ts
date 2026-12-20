function chooseKey(ring: { primary: number; ids: number[] }, use: string, id: number): number {
  if (use === "write") return ring.ids.includes(ring.primary) ? ring.primary : -1
  return ring.ids.includes(id) ? id : -1
}
