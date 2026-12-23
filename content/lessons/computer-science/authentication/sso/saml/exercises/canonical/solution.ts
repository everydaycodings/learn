// The text a signature covers: line start and every line indented further, minus the Signature line, with the start line's indent removed from each.
function canonical(lines: string[], start: number): string {
  const base = lines[start].length - lines[start].trimStart().length
  const out: string[] = []
  for (let j = start; j < lines.length; j++) {
    const indent = lines[j].length - lines[j].trimStart().length
    if (j > start && indent <= base) break
    if (j > start && lines[j].trimStart().startsWith("Signature ")) continue
    out.push(lines[j].slice(base))
  }
  return out.join("\n")
}
