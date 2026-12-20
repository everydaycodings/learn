// Turn plain ASCII text into a list of byte values: "A" becomes [65].
// In TypeScript text.charCodeAt(i) is the code of character i.
function toBytes(text: string): number[] {
  return Array.from(text, (c) => c) // replace c with its code
}
