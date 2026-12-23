import { BlockList, isIP } from "node:net"
import { APIError, createAuthMiddleware } from "better-auth/api"
import type { Hono } from "hono"

// @step client-ip
// Which address is the person at? Believe the X-Forwarded-For header only when the connection
// came from a proxy you run. Then read the chain from the right: each proxy adds the address it saw,
// so the right end is the first one we can trust, and the left end is whatever the client wrote.
const plain = (ip: string) => ip.replace(/^::ffff:/i, "") // an IPv4 address inside an IPv6 socket

function trustedList(trusted: string[]) {
  const list = new BlockList()
  for (const t of trusted) {
    const [address, prefix] = t.split("/")
    const family = isIP(address) === 6 ? "ipv6" : "ipv4"
    if (prefix === undefined) list.addAddress(address, family)
    else list.addSubnet(address, Number(prefix), family)
  }
  return (ip: string) => isIP(plain(ip)) !== 0 && list.check(plain(ip), isIP(plain(ip)) === 6 ? "ipv6" : "ipv4")
}

export function clientIp(forwarded: string | null, peer: string, trusted: string[]): string {
  const isProxy = trustedList(trusted)
  if (!isProxy(peer)) return plain(peer) // not one of our proxies: the header is the client's own writing
  const hops = (forwarded ?? "").split(",").map((h) => plain(h.trim())).filter(Boolean)
  for (let i = hops.length - 1; i >= 0; i--) {
    if (isIP(hops[i]) === 0) return plain(peer) // junk in the chain: do not guess
    if (!isProxy(hops[i])) return hops[i]
  }
  return hops[0] ?? plain(peer) // every hop was ours: an internal caller
}

// Wrap the app so that everything behind it sees one clean address in X-Forwarded-For.
// The node server passes the socket in the second argument.
export const behindProxy = (app: Hono, trusted: string[]) => (req: Request, env?: { incoming?: { socket?: { remoteAddress?: string } } }) => {
  const peer = env?.incoming?.socket?.remoteAddress ?? "unknown"
  const headers = new Headers(req.headers)
  headers.set("x-forwarded-for", clientIp(req.headers.get("x-forwarded-for"), peer, trusted))
  return app.fetch(new Request(req, { headers }), env)
}
// @end

// @step throttle
// Slow the guesses, never lock the account. Five free failures for one address on one account,
// then 1, 2, 4, 8 ... seconds up to fifteen minutes. A correct sign-in clears the count.
export const FREE = 5
export const CAP = 900
export const delayFor = (failures: number) => (failures < FREE ? 0 : Math.min(CAP, 2 ** (failures - FREE)))

const within = (times: number[] | undefined, now: number, span: number) => (times ?? []).filter((t) => t > now - span)

// ponytail: in memory, so it counts per process. With several servers keep the same counters in Redis or the database.
export class Throttle {
  private pair = new Map<string, { n: number; until: number }>()
  private byIp = new Map<string, number[]>()
  private byAccount = new Map<string, number[]>()

  check(ip: string, account: string, now: number) {
    const wait = Math.max(0, (this.pair.get(`${ip}|${account}`)?.until ?? 0) - now)
    const ipFails = within(this.byIp.get(ip), now, 600)
    const ipWait = ipFails.length >= 20 ? ipFails[0] + 600 - now : 0 // one address, twenty failures in ten minutes
    const challenge = within(this.byAccount.get(account), now, 3600).length >= 20 // many addresses on one account
    const retryAfter = Math.ceil(Math.max(wait, ipWait))
    return { allowed: retryAfter === 0, retryAfter, challenge } // challenge: ask for a second factor, but do not lock
  }
  fail(ip: string, account: string, now: number) {
    const n = (this.pair.get(`${ip}|${account}`)?.n ?? 0) + 1
    this.pair.set(`${ip}|${account}`, { n, until: now + delayFor(n) })
    this.byIp.set(ip, [...within(this.byIp.get(ip), now, 600), now])
    this.byAccount.set(account, [...within(this.byAccount.get(account), now, 3600), now])
  }
  ok(ip: string, account: string) {
    this.pair.delete(`${ip}|${account}`)
  }
}
// @end

// @step plugin
// Better Auth's own limiter counts requests per address and path. It knows nothing about accounts,
// so this plugin adds the account-aware throttle in front of the sign-in route.
const signIn = (ctx: { path?: string }) => ctx.path === "/sign-in/email"
const who = (ctx: { headers?: Headers; body?: { email?: unknown } }) => [ctx.headers?.get("x-forwarded-for") ?? "unknown", String(ctx.body?.email ?? "").trim().toLowerCase()] as const

export const accountThrottle = (throttle: Throttle, clock = () => Date.now() / 1000) => ({
  id: "account-throttle",
  hooks: {
    before: [{
      matcher: signIn,
      handler: createAuthMiddleware(async (ctx) => {
        const d = throttle.check(...who(ctx), clock())
        if (!d.allowed) throw new APIError("TOO_MANY_REQUESTS", { message: `Too many attempts. Try again in ${d.retryAfter} seconds.` }, { "retry-after": String(d.retryAfter) })
      }),
    }],
    after: [{
      matcher: signIn,
      handler: createAuthMiddleware(async (ctx) => {
        const returned = ctx.context.returned as { statusCode?: number } | Error | undefined
        if (returned && "statusCode" in returned && returned.statusCode === 429) return // refused attempts are not new guesses
        if (returned instanceof Error) throttle.fail(...who(ctx), clock())
        else throttle.ok(...who(ctx))
      }),
    }],
  },
})
// @end
