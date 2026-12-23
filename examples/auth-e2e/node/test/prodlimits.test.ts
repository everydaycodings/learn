import test from "node:test"
import assert from "node:assert/strict"
import { setup } from "./helpers.ts"
import { accountThrottle, behindProxy, clientIp, CAP, delayFor, Throttle } from "../src/prodlimits.ts"

const PW = "correct horse battery"
const PROXY = ["10.0.0.0/8"]

test("client ip: the header counts only when a proxy we run sent it, and it is read from the right", () => {
  assert.equal(clientIp("203.0.113.7", "10.0.0.5", PROXY), "203.0.113.7", "one proxy, the address it saw")
  assert.equal(clientIp("9.9.9.9, 203.0.113.7", "10.0.0.5", PROXY), "203.0.113.7", "the left end is the client's own writing")
  assert.equal(clientIp("203.0.113.7, 10.0.0.9", "10.0.0.5", PROXY), "203.0.113.7", "two of our proxies in a row")
  assert.equal(clientIp("9.9.9.9", "203.0.113.99", PROXY), "203.0.113.99", "a direct connection: the header is ignored")
  assert.equal(clientIp(null, "10.0.0.5", PROXY), "10.0.0.5", "no header")
  assert.equal(clientIp("not-an-ip", "10.0.0.5", PROXY), "10.0.0.5", "junk is not guessed at")
  assert.equal(clientIp("9.9.9.9, junk, 203.0.113.7", "10.0.0.5", PROXY), "203.0.113.7", "junk to the left of a good hop does not matter")
  assert.equal(clientIp("203.0.113.7, junk", "10.0.0.5", PROXY), "10.0.0.5", "junk to the right of it does")
  assert.equal(clientIp("10.1.1.1", "10.0.0.5", PROXY), "10.1.1.1", "every hop is ours: an internal caller")
  assert.equal(clientIp("203.0.113.7", "::ffff:10.0.0.5", PROXY), "203.0.113.7", "IPv4 inside an IPv6 socket")
  assert.equal(clientIp("2001:db8::7", "10.0.0.5", PROXY), "2001:db8::7", "an IPv6 client")
  assert.equal(clientIp("203.0.113.7", "10.0.0.5", ["10.0.0.5"]), "203.0.113.7", "a single address works as well as a range")
  assert.equal(clientIp("203.0.113.7", "11.0.0.5", PROXY), "11.0.0.5", "outside the range")
})

test("throttle: five free failures, then 1, 2, 4 ... seconds, at most fifteen minutes, and never a lock", () => {
  assert.deepEqual([0, 4, 5, 6, 7, 8, 14, 15, 40].map(delayFor), [0, 0, 1, 2, 4, 8, 512, 900, 900])
  assert.equal(CAP, 900)
  const t = new Throttle()
  const now = 1000
  for (let i = 0; i < 5; i++) { assert.equal(t.check("1.1.1.1", "alice", now).allowed, true); t.fail("1.1.1.1", "alice", now) }
  assert.deepEqual(t.check("1.1.1.1", "alice", now), { allowed: false, retryAfter: 1, challenge: false })
  assert.equal(t.check("1.1.1.1", "alice", now + 1).allowed, true, "the delay passes by itself")
  t.fail("1.1.1.1", "alice", now + 1)
  assert.equal(t.check("1.1.1.1", "alice", now + 2).retryAfter, 1, "the next delay is 2 seconds, 1 of them used")
  assert.equal(t.check("2.2.2.2", "alice", now).allowed, true, "the same account from another address is not slowed")
  assert.equal(t.check("1.1.1.1", "bob", now).allowed, true, "another account from the same address is not slowed")
  t.ok("1.1.1.1", "alice")
  assert.equal(t.check("1.1.1.1", "alice", now + 2).allowed, true, "a correct sign-in clears the count")
})

test("throttle: twenty failures from one address slow the address, and many addresses on one account raise a flag, not a lock", () => {
  const t = new Throttle()
  for (let i = 0; i < 20; i++) t.fail("1.1.1.1", `user${i}`, 100 + i) // one address, twenty accounts
  assert.deepEqual(t.check("1.1.1.1", "someone-new", 120), { allowed: false, retryAfter: 580, challenge: false })
  assert.equal(t.check("1.1.1.1", "someone-new", 701).allowed, true, "ten minutes after the first failure")
  const u = new Throttle()
  for (let i = 0; i < 20; i++) u.fail(`198.51.100.${i}`, "alice", 100 + i) // twenty addresses, one account
  const d = u.check("203.0.113.50", "alice", 200)
  assert.equal(d.allowed, true, "the real Alice is not locked out by guesses from elsewhere")
  assert.equal(d.challenge, true, "but she is asked for more than a password")
})

async function verifiedAlice(ctx: Awaited<ReturnType<typeof setup>>) {
  const b = ctx.newBrowser()
  await b.post("/api/auth/sign-up/email", { name: "Alice", email: "alice@example.com", password: PW })
  const link = new URL(ctx.outbox.at(-1)!.url)
  await b.get(link.pathname + link.search)
}

const attempt = (send: (r: Request, env?: any) => Response | Promise<Response>, forwarded: string, peer: string, password = "wrong") =>
  send(new Request("https://example.com/api/auth/sign-in/email", {
    method: "POST",
    headers: { origin: "https://example.com", "content-type": "application/json", "x-forwarded-for": forwarded },
    body: JSON.stringify({ email: "alice@example.com", password }),
  }), { incoming: { socket: { remoteAddress: peer } } })

test("real library: with the default header setting, a forged address buys unlimited guesses", async () => {
  const ctx = await setup()
  await verifiedAlice(ctx)
  const seen = new Set<number>()
  // the rate limit is 10 a minute per address, and the attacker writes a new address every time
  for (let i = 0; i < 14; i++) seen.add((await attempt((r) => ctx.app.fetch(r), `198.51.100.${i}`, "10.0.0.5")).status)
  assert.deepEqual([...seen], [401], "fourteen wrong guesses, none limited")
  // control: the same guesses from one address do hit the limit
  let last = 0
  for (let i = 0; i < 14; i++) last = (await attempt((r) => ctx.app.fetch(r), "203.0.113.200", "10.0.0.5")).status
  assert.equal(last, 429)
})

test("real library: behind our proxy rule, forging the left end changes nothing, and Alice is never locked out", async () => {
  let now = 1000
  const throttle = new Throttle()
  const ctx = await setup(false, (o) => { o.plugins = [...o.plugins, accountThrottle(throttle, () => now) as any] })
  await verifiedAlice(ctx)
  const edge = behindProxy(ctx.app, PROXY)
  const statuses: number[] = []
  let refused!: Response
  for (let i = 0; i < 7; i++) {
    const res = await attempt(edge, `198.51.100.${i}, 203.0.113.7`, "10.0.0.5") // the attacker forges a new left end each time
    statuses.push(res.status)
    if (res.status === 429) refused = res
  }
  assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429, 429])
  assert.equal(refused.headers.get("retry-after"), "1")
  assert.match((await refused.json() as any).message, /Try again in 1 seconds/)
  // the attacker is slowed, even with the right password
  assert.equal((await attempt(edge, "1.2.3.4, 203.0.113.7", "10.0.0.5", PW)).status, 429)
  // Alice, from her own address, signs in at once
  assert.equal((await attempt(edge, "198.51.100.77", "10.0.0.5", PW)).status, 200)
  // after the delay the attacker may guess again, and the delay doubles
  now += 1
  assert.equal((await attempt(edge, "203.0.113.7", "10.0.0.5")).status, 401)
  assert.equal((await attempt(edge, "203.0.113.7", "10.0.0.5")).status, 429)
  assert.equal(throttle.check("203.0.113.7", "alice@example.com", now).retryAfter, 2)
})

test("real library: a direct connection cannot pick its address by writing a header", async () => {
  const throttle = new Throttle()
  const ctx = await setup(false, (o) => { o.plugins = [...o.plugins, accountThrottle(throttle, () => 1000) as any] })
  await verifiedAlice(ctx)
  const edge = behindProxy(ctx.app, PROXY)
  const statuses: number[] = []
  for (let i = 0; i < 6; i++) statuses.push((await attempt(edge, `198.51.100.${i}`, "203.0.113.99")).status) // peer is not a proxy
  assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429])
})

test("real library: Better Auth's own trustedProxies option reads the same chain", async () => {
  const ctx = await setup(false, (o) => {
    o.advanced = { ...o.advanced, ipAddress: { ipAddressHeaders: ["x-forwarded-for"], trustedProxies: PROXY } } as any
  })
  await verifiedAlice(ctx)
  const statuses = new Set<number>()
  let last = 0
  // each request writes a new left end, and the proxy adds the real address on the right
  for (let i = 0; i < 12; i++) { last = (await attempt((r) => ctx.app.fetch(r), `198.51.100.${i}, 203.0.113.7`, "10.0.0.5")).status; statuses.add(last) }
  assert.equal(last, 429, "the limiter keyed on 203.0.113.7")
  assert.deepEqual([...statuses].sort(), [401, 429])
})
