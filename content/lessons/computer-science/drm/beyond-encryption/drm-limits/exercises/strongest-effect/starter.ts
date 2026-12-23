// Given what each switched-on defence does against one threat, return the strongest effect, in the order "stops", "limits", "traces", "may trace", "none" ("none" for an empty list).
function strongest(cells: string[]): string {
  const order = ["stops", "limits", "traces", "may trace", "none"]
  return cells[0] ?? "none" // not finished: which of the cells comes first in `order`?
}
