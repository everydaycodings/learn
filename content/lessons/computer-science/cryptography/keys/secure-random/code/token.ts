// A key, a reset token and a fair die from node:crypto, which uses the operating system's secure generator.
import { randomBytes, randomInt } from "node:crypto"

// @step key
const key = randomBytes(32) // @note 32 random bytes from the operating system. Never Math.random for this.
// @end

// @step reset
const token = "rst_" + randomBytes(16).toString("hex") // @note 16 random bytes are 128 bits. Hex writes each byte as two characters. The rst_ prefix is only a label.
const other = "rst_" + randomBytes(16).toString("hex")
// @end

// @step die
const rolls = Array.from({ length: 600 }, () => randomInt(1, 7)) // @note randomInt(1, 7) gives 1 to 6. The upper end is excluded, and Node avoids modulo bias.
// @end

// @step demo
console.log("key          :", key.length, "bytes")
console.log("reset token  :", token.length, "characters, prefix", token.slice(0, 4))
console.log("two tokens   :", token !== other ? "differ" : "SAME") // @note Two equal tokens would mean the generator is broken, so we print the fact.
console.log("die rolls    :", rolls.length, "rolls, lowest", Math.min(...rolls), "highest", Math.max(...rolls))
// @end
