// Given to you: decodeText(part), the text that one base64url part holds, or null if the part is not strict base64url or not valid text.
function decodeText(part: string): string | null {
  if (!/^[A-Za-z0-9_-]*$/.test(part) || part.length % 4 === 1) return null
  try {
    const plain = atob(part.replace(/-/g, "+").replace(/_/g, "/"))
    if (btoa(plain).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_") !== part) return null
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(plain, (c) => c.charCodeAt(0)))
  } catch {
    return null
  }
}
