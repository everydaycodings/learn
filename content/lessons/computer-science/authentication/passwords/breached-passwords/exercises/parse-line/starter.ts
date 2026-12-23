// Split a reply line "SUFFIX:count" into [suffix in upper case, count as a number]. A line may end in a line break character.
function parseLine(line: string): [string, number] {
  const [suffix, count] = line.trim().split(":")
  return [suffix, count] // not finished: is the count a number? is the suffix in one case?
}
