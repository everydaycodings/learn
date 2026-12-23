// Given what each switched-on defence does against one threat, return the strongest effect, in the order "stops", "limits", "traces", "may trace", "none" ("none" for an empty list).
function strongest(cells: string[]): string {
  const order = ["stops", "limits", "traces", "may trace", "none"]
  return order.find((e) => cells.includes(e)) ?? "none"
}
