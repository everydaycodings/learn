// Primer registry. id = file name in content/primers/<id>.mdx. No imports, so a Node check can load it.
// Order matters: a primer may rely only on the ones before it.
export const PRIMERS = {
  "bits-and-bytes": { topic: "bits and bytes", minutes: 2 },
  hex: { topic: "hex", minutes: 2 },
  xor: { topic: "XOR", minutes: 2 },
  rotate: { topic: "rotating bits", minutes: 2 },
  modulo: { topic: "clock arithmetic (modulo)", minutes: 2 },
} as const

export type PrimerId = keyof typeof PRIMERS
export const PRIMER_IDS = Object.keys(PRIMERS) as PrimerId[]
