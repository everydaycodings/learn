// Given to you: b64urlOfHex turns a key ID written in hex into base64url text.
const b64urlOfHex = (h: string) => btoa(String.fromCharCode(...(h.match(/../g) ?? []).map((x) => parseInt(x, 16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
