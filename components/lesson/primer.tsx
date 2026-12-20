import type { ComponentType } from "react"
import { PRIMERS, type PrimerId } from "./primers/ids"
import "./primer.css"

const BODY: Record<PrimerId, () => Promise<{ default: ComponentType }>> = {
  "bits-and-bytes": () => import("@/content/primers/bits-and-bytes.mdx"),
  hex: () => import("@/content/primers/hex.mdx"),
  xor: () => import("@/content/primers/xor.mdx"),
  rotate: () => import("@/content/primers/rotate.mdx"),
  modulo: () => import("@/content/primers/modulo.mdx"),
}

/** A short explainer that opens in place, for a reader missing a basic idea. Self-contained: safe inside a Scrolly step. */
export async function Primer({ id }: { id: PrimerId }) {
  const { default: Body } = await BODY[id]()
  const p = PRIMERS[id]
  return (
    <details className="l-primer">
      <summary>New to {p.topic}? A {p.minutes} minute primer</summary>
      <div className="l-primer-body"><Body /></div>
    </details>
  )
}
