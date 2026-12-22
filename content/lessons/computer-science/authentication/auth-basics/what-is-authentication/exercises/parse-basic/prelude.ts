// Given to you: b64decode(text) turns base64 text into the text it holds, or returns null when it is not valid base64.
function b64decode(text: string): string | null {
  if (text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) return null
  return new TextDecoder().decode(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)))
}
