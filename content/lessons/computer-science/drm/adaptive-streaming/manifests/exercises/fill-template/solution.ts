// Replace $RepresentationID$, $Number$ and $Time$ in a segment template. A name may appear more than once.
function fillTemplate(template: string, id: string, number: number, time: number): string {
  return template.split("$RepresentationID$").join(id).split("$Number$").join(String(number)).split("$Time$").join(String(time))
}
