const MASK = (1n << 64n) - 1n
const lane = (h: string): bigint => BigInt("0x" + h) // a lane arrives as 16 hex characters
const hexlane = (v: bigint): string => v.toString(16).padStart(16, "0") // and goes back as 16 hex characters
const rotl64 = (x: bigint, n: number): bigint => ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK // turn a lane left by n bits
