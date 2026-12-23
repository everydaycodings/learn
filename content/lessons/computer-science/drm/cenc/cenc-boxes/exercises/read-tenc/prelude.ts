// Given to you: toHex turns a list of bytes into hex text.
const toHex = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
