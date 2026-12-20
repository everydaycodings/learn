const MASK = (1n << 64n) - 1n
const lane = (h: string): bigint => BigInt("0x" + h) // a lane arrives as 16 hex characters
const hexlane = (v: bigint): string => v.toString(16).padStart(16, "0") // and goes back as 16 hex characters
const rotl64 = (x: bigint, n: number): bigint => ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK // turn a lane left by n bits
const RHO = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14] // turn amounts, lane (x, y) at index x + 5y
