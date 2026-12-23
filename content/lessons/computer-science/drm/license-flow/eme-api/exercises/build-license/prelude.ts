// Given to you: KEYS maps a key ID (hex) to its content key (hex). b64urlOfHex turns hex into base64url text.
const KEYS: Record<string, string> = { "7c745cac571cf7d74128e25c83c9a84e": "8a2f2a112c8b2bb32350df1dc6e93ae1" }
const b64urlOfHex = (h: string) => btoa(String.fromCharCode(...(h.match(/../g) ?? []).map((x) => parseInt(x, 16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
