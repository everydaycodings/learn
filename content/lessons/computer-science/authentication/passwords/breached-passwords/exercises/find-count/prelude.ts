// Given to you: parseLine(line) returns [suffix in upper case, count as a number] for one "SUFFIX:count" line.
function parseLine(line: string): [string, number] {
  const [suffix, count] = line.trim().split(":")
  return [suffix.toUpperCase(), Number(count)]
}
