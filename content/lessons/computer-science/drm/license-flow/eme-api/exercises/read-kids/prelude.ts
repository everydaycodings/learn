// Given to you: b64urlDecode returns the bytes of base64url text, or null if the text has padding, a wrong character or leftover bits. toHex writes bytes in hex.
function b64urlDecode(s: string): number[] | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) return null
  const bytes = Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") === s ? bytes : null
}
const toHex = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
