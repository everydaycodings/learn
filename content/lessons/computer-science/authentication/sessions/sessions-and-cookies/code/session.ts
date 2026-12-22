// A session store with idle and absolute timeouts, a new id at login and rotation, and the Set-Cookie header. Node built-ins only.
// Time is a number of seconds passed in, so the output is the same on every run.
import { randomBytes } from "node:crypto"

const IDLE = 1800 // 30 minutes without use
const ABSOLUTE = 28800 // 8 hours since login

// @step id
function realId(): string {
  return randomBytes(16).toString("hex") // @note 16 bytes from the operating system's secure generator: 128 bits, written as 32 hex characters. Never Math.random.
}
function pretendId(n: number): string {
  let s = ""
  for (let j = 0; j < 16; j++) s += ((n * 37 + j * 11 + 5) % 256).toString(16).padStart(2, "0") // @note Only for this demo: a counter turned into 32 hex characters, so every run prints the same ids.
  return s
}
function wellFormed(id: string): boolean {
  return typeof id === "string" && /^[0-9a-f]{32}$/.test(id) // @note Anything that is not exactly 32 lowercase hex characters is refused before the store is even asked: empty, short, long, or a name like constructor.
}
// @end

type Row = { user: string; created: number; seen: number } // user "" means nobody has logged in yet

class Store {
  rows = new Map<string, Row>()
  newId: () => string
  constructor(newId: () => string) { this.newId = newId }

  // @step create
  create(user: string, now: number): string {
    const id = this.newId()
    this.rows.set(id, { user, created: now, seen: now }) // @note The server keeps the facts. The browser only holds the id.
    return id
  }
  // @end

  // @step lookup
  lookup(id: string, now: number): string | null {
    if (!wellFormed(id)) return null // @note A bad shape never reaches the Map.
    const row = this.rows.get(id)
    if (!row) return null // @note Unknown id: nobody. Includes ids that were destroyed.
    if (now - row.seen >= IDLE || now - row.created >= ABSOLUTE) { // @note Two clocks. Idle restarts at every use. Absolute never restarts. Reaching either limit ends the session.
      this.rows.delete(id) // @note Remove the row, so an expired id cannot come back.
      return null
    }
    row.seen = now // @note A use restarts the idle clock, and only that one.
    return row.user
  }
  // @end

  // @step rotate
  rotate(id: string, now: number): string | null {
    const user = this.lookup(id, now)
    if (user === null) return null // @note Only a live session can be rotated.
    const old = this.rows.get(id)!
    this.rows.delete(id) // @note The old id stops working at once.
    const fresh = this.newId()
    this.rows.set(fresh, { user, created: old.created, seen: now }) // @note created is copied, not reset. Otherwise rotating every few minutes would make the absolute limit never arrive.
    return fresh
  }
  // @end

  // @step login
  login(oldId: string, user: string, now: number): string {
    this.destroy(oldId) // @note Whatever id the browser sent is thrown away, even if it looks fine. This is what stops session fixation.
    return this.create(user, now) // @note A brand new id and a fresh absolute clock: logging in is a new start.
  }
  // @end

  // @step destroy
  destroy(id: string): void { this.rows.delete(id) } // @note Logout removes the row on the server. Clearing the cookie in the browser alone would leave the id working for anyone who copied it.
  destroyAll(user: string): number { // @note Log out everywhere: remove every row of one user, for example after a password change.
    let n = 0
    for (const [id, row] of this.rows) if (row.user === user) { this.rows.delete(id); n++ }
    return n
  }
  // @end
}

// @step cookie
function setCookie(name: string, value: string, maxAge: number, path: string, domain: string, secure: boolean, httpOnly: boolean, sameSite: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(name)) throw new Error("bad cookie name")
  if (!/^[A-Za-z0-9._~+/=-]*$/.test(value)) throw new Error("bad cookie value") // @note No semicolon, space, quote or line break in a value: that is how a header gets cut in two.
  if (name.startsWith("__Host-") && !(secure && path === "/" && domain === "")) throw new Error("__Host- needs Secure, Path=/ and no Domain") // @note The three rules browsers check for this prefix. The server keeps to them, so a mistake shows up in testing and not as a cookie that silently vanishes.
  if (sameSite === "None" && !secure) throw new Error("SameSite=None needs Secure") // @note Browsers ignore a SameSite=None cookie that is not Secure.
  let h = `${name}=${value}; Max-Age=${maxAge}`
  if (domain) h += `; Domain=${domain}`
  if (path) h += `; Path=${path}`
  if (secure) h += "; Secure"
  if (httpOnly) h += "; HttpOnly" // @note Scripts cannot read this cookie.
  if (sameSite) h += `; SameSite=${sameSite}`
  return h
}
// @end

const show = (u: string | null) => (u === null ? "none" : u === "" ? "anonymous" : u)
let n = 0
const store = new Store(() => pretendId(++n))
console.log(`real id from the secure generator: ${realId().length} hex characters`)
const id = store.create("alice", 0)
console.log(`alice logs in at t=0, id ${id}`)
console.log(`Set-Cookie: ${setCookie("__Host-sid", id, ABSOLUTE, "/", "", true, true, "Lax")}`)
for (const t of [600, 2000, 3800, 3900]) console.log(`lookup t=${String(t).padEnd(5)} : ${show(store.lookup(id, t))}`)
const anon = store.create("", 5000)
console.log(`before login      : ${show(store.lookup(anon, 5001))}`)
const logged = store.login(anon, "alice", 5100)
console.log(`after login       : new id ${logged !== anon}, old id ${show(store.lookup(anon, 5101))}, new id ${show(store.lookup(logged, 5101))}`)
const rot = store.rotate(logged, 5200)!
console.log(`after rotate      : old id ${show(store.lookup(logged, 5201))}, new id ${show(store.lookup(rot, 5201))}`)
const busy = store.create("alice", 6000)
for (let t = 7200; t <= 6000 + 27600; t += 1200) store.lookup(busy, t)
console.log(`used every 1200 s : at t=34900 ${show(store.lookup(busy, 34900))}`)
console.log("attacks on lookup")
for (const [name, bad] of [["empty id", ""], ["unknown id", "0".repeat(32)], ["constructor", "constructor"], ["short id", rot.slice(0, 8)]]) console.log(`  ${name.padEnd(12)}: ${show(store.lookup(bad, 5300))}`)
store.destroy(rot)
console.log(`after logout      : ${show(store.lookup(rot, 5400))}`)
console.log(`Set-Cookie: ${setCookie("__Host-sid", "", 0, "/", "", true, true, "Lax")}`)
store.create("alice", 0); store.create("bob", 0); store.create("alice", 0)
console.log(`log out everywhere: ${store.destroyAll("alice")} removed, ${store.rows.size} left`)
console.log("cookie checks")
for (const [name, args] of [["Domain on __Host-", ["__Host-sid", id, 60, "/", "example.com", true, true, "Lax"]], ["None without Secure", ["sid", id, 60, "/", "", false, true, "None"]], ["semicolon in value", ["sid", "a;b", 60, "/", "", true, true, "Lax"]]] as const) {
  try { setCookie(...(args as unknown as Parameters<typeof setCookie>)); console.log(`  ${name.padEnd(19)}: accepted`) } catch (e) { console.log(`  ${name.padEnd(19)}: refused (${(e as Error).message})`) }
}
