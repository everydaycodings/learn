// Return the index of the element with this ID, or -1 when no element has it or more than one does.
function findById(ids: string[], id: string): number {
  const first = ids.indexOf(id)
  return first >= 0 && ids.indexOf(id, first + 1) < 0 ? first : -1
}
