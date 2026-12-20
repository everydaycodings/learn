"use client"
// Three predictions, each built from the real numbers in lib/otp.ts.
import { EXAMPLE, REUSE, PAD, encrypt, keyFor, leak, text } from "@/lib/otp"
import { Predict } from "../predict"
import { hx } from "./parts"

const C = encrypt(text(EXAMPLE.message), EXAMPLE.pad)!
const FAKE = keyFor(C, text(EXAMPLE.other))
const R1 = encrypt(text(REUSE.m1), REUSE.pad)!, R2 = encrypt(text(REUSE.m2), REUSE.pad)!
const LEAK = leak(R1, R2)

export function OtpPredict({ kind }: { kind: "bit" | "fake" | "cancel" }) {
  if (kind === "bit")
    return (
      <Predict
        answer="even"
        hint="The key bit came from a fair coin. Think about each message bit in turn: could it have produced a locked bit of 1?"
        why={<>Locked bit 1 comes from message 0 with key 1, and from message 1 with key 0. Both keys are equally likely, so the locked bit says nothing about the message bit.</>}
        choices={[{ value: "zero", label: "The message bit must be 0" }, { value: "one", label: "The message bit must be 1" }, { value: "even", label: "It could be 0 or 1, equally likely" }]}
      >
        You see a locked bit of 1. The key bit was picked by a fair coin and you do not know it. What was the message bit?
      </Predict>
    )
  if (kind === "fake")
    return (
      <Predict
        answer={hx(FAKE[0])}
        hint="The key byte is the locked byte XOR the message byte. The locked byte is dd and D is 44 in hex."
        why={<>The first locked byte is {hx(C[0])} and D is {hx(text("D")[0])}. {hx(C[0])} ⊕ {hx(text("D")[0])} = {hx(FAKE[0])}. The real pad starts with {hx(PAD[0])}, so this is a different key.</>}
        choices={[hx(FAKE[0]), hx(EXAMPLE.pad[0]), hx(C[0] ^ 1), "00"].map((v) => ({ value: v, label: v, mono: true }))}
      >
        The locked message starts with the byte {hx(C[0])}. We want a key that opens it to DEFEND, whose first letter D is the byte 44. What is the first byte of that key?
      </Predict>
    )
  return (
    <Predict
      answer="xor"
      hint="Write each locked byte as message ⊕ pad. When you XOR the two, the pad appears twice."
      why={<>(m1 ⊕ pad) ⊕ (m2 ⊕ pad) = m1 ⊕ m2, because a ⊕ a = 0. The first byte is {hx(LEAK[0])}, which is the first letters M and B XORed together. The pad is gone.</>}
      choices={[{ value: "pad", label: "The pad" }, { value: "xor", label: "Message 1 ⊕ message 2" }, { value: "zero", label: "Nothing: all zeros" }]}
    >
      Two messages were locked with the same pad. You XOR the two locked messages together. What is left?
    </Predict>
  )
}
