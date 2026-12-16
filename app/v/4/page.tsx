import type { Metadata } from "next"
import { FieldGuide } from "@/components/variants/v4/field-guide"

export const metadata: Metadata = { title: "learn.everydaycodings: a field guide to how things work" }

export default function Page() {
  return <FieldGuide />
}
