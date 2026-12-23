// After sign-in the page may ask to go to ?next=<address>. Return the address only if it is a path on this site, otherwise "/".
// A path starts with one slash and the next character is not a slash or a backslash. Refuse any control character (code below 32), such as a tab or a line break.
function safeNext(next: string): string {
  if (next[0] !== "/" || next[1] === "/" || next[1] === "\\") return "/"
  for (const c of next) if (c.charCodeAt(0) < 32) return "/"
  return next
}
