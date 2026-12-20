// Storing a password with a random salt, a pepper and PBKDF2. Node built-ins only.
// PBKDF2 (RFC 8018) is the one password hash all five languages have built in. Prefer Argon2id where you can: see the next lesson.
import { createHash, createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto"

const ITERATIONS = 600_000 // @note OWASP's current figure for PBKDF2-HMAC-SHA256. Each guess an attacker makes costs this many hash calls.
const PEPPER = Buffer.from("demo-pepper-from-a-secrets-manager") // @note A secret shared by every record, kept OUT of the database. In production it comes from a vault or an HSM.

// @step store
function store(password: string, pepper: Buffer): string {
  const salt = randomBytes(16) // @note A fresh 16-byte random salt for every password, every time the password changes.
  const dk = pbkdf2Sync(password, salt, ITERATIONS, 32, "sha256") // @note The slow, salted part. The salt is an input of the function itself, so no careless joining.
  const tag = createHmac("sha256", pepper).update(dk).digest("hex") // @note The pepper: one more step with a key the database does not hold. Without it a stolen table cannot even be checked.
  return `$pbkdf2-sha256$i=${ITERATIONS}$${salt.toString("hex")}$${tag}` // @note A record in the style of the PHC string format: the algorithm, its cost, the salt, the result.
}
// @end

// @step verify
function verify(record: string, password: string, pepper: Buffer): boolean {
  const [, algo, params, saltHex, want] = record.split("$") // @note Everything needed except the pepper is in the record itself.
  const iterations = Number(params.slice(2)) // @note Read the cost from the record, so you can raise it for new users without breaking old ones.
  const dk = pbkdf2Sync(password, Buffer.from(saltHex, "hex"), iterations, 32, "sha256")
  const got = createHmac("sha256", pepper).update(dk).digest("hex")
  return algo === "pbkdf2-sha256" && timingSafeEqual(Buffer.from(got), Buffer.from(want)) // @note Compare in constant time.
}
// @end

// @step migrate
const wrapLegacy = (oldHashHex: string, pepper: Buffer) => store(oldHashHex, pepper).replace("$", () => "$wrapped-") // @note The database only ever held sha256(password). Treat that old hash as the password and store it properly. No user has to log in. The name wrapped- marks it, so the normal verify refuses it.

const verifyLegacy = (record: string, password: string, pepper: Buffer) =>
  record.startsWith("$wrapped-") && // @note Only accept a wrapped record here. Without the mark, a thief could type a stolen old hash as the password and get in.
  verify(record.replace("$wrapped-", () => "$"), createHash("sha256").update(password).digest("hex"), pepper) // @note At login, compute the old hash first, then check the wrapper.
// @end

const yes = (b: boolean) => (b ? "True" : "False")
const a = store("hunter2", PEPPER)
const b = store("hunter2", PEPPER)
console.log("record format:", a.split("$").slice(0, 3).join("$") + "$<salt>$<hash>")
console.log("salt bytes in the record:", Buffer.from(a.split("$")[3], "hex").length)
console.log("same password, two records equal:", yes(a === b))
console.log("verify right password:", yes(verify(a, "hunter2", PEPPER)))
console.log("verify wrong password:", yes(verify(a, "hunter3", PEPPER)))
console.log("verify with the wrong pepper:", yes(verify(a, "hunter2", Buffer.from("another-pepper"))))
const old = createHash("sha256").update("hunter2").digest("hex")
const wrapped = wrapLegacy(old, PEPPER)
console.log("migrated old hash verifies:", yes(verifyLegacy(wrapped, "hunter2", PEPPER)))
console.log("migrated, wrong password:", yes(verifyLegacy(wrapped, "hunter3", PEPPER)))
console.log("stolen old hash typed as the password:", yes(verify(wrapped, old, PEPPER)))
