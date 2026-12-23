// Build the URL of one segment. Replace $Number$ in the template with the segment number, and put the base in front, with exactly one / between them (the base may or may not end with one).
function segmentUrl(base: string, template: string, number: number): string {
  return base.replace(/\/+$/, "") + "/" + template.split("$Number$").join(String(number))
}
