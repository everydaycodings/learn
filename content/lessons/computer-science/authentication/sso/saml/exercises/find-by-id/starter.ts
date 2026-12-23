// Return the index of the element with this ID, or -1 when no element has it or more than one does.
function findById(ids: string[], id: string): number {
  return ids.indexOf(id) // not finished: what if the ID appears twice?
}
