// Return the value of one attribute in a list such as A=1,B="x,y" (without quotes), or "" if it is not there.
function attrValue(list: string, name: string): string {
  let i = 0
  while (i < list.length) {
    const eq = list.indexOf("=", i)
    if (eq < 0) break
    const quoted = list[eq + 1] === '"'
    const start = eq + (quoted ? 2 : 1)
    let end = list.indexOf(quoted ? '"' : ",", start)
    if (end < 0) end = list.length
    if (list.slice(i, eq) === name) return list.slice(start, end)
    i = end + (quoted ? 2 : 1)
  }
  return ""
}
