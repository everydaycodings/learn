function canRetire(ring: { primary: number; ids: number[] }, id: number, used: number[]): boolean {
  return ring.ids.includes(id) && id !== ring.primary && !used.includes(id)
}
