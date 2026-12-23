import type { Mail } from "./authconfig.ts"

type Send = (path: string, init?: RequestInit) => Promise<Response>

// A tiny browser: it keeps cookies between requests and sends the headers a browser would.
// @step browser
export function browser(send: Send, origin: string, ip: string) {
  const jar = new Map<string, string>()
  const request = async (method: string, path: string, body?: unknown) => {
    const res = await send(path, {
      method,
      redirect: "manual",
      headers: {
        origin,
        "x-forwarded-for": ip, // a real proxy sets this; the rate limiter keys on it
        "content-type": "application/json",
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split("; ")
      const eq = pair.indexOf("=")
      const gone = attrs.some((a) => a.toLowerCase() === "max-age=0")
      if (gone || pair.slice(eq + 1) === "") jar.delete(pair.slice(0, eq))
      else jar.set(pair.slice(0, eq), pair.slice(eq + 1))
    }
    return res
  }
  return { jar, request, post: (p: string, b: unknown) => request("POST", p, b), get: (p: string) => request("GET", p) }
}
// @end

// @step journey
// Alice's whole life with the service: sign up, verify, sign in, add a second factor,
// sign out, sign in with the code, then forget her password and reset it.
export async function aliceJourney(
  b: ReturnType<typeof browser>,
  outbox: Mail[],
  codeFor: (otpauthUrl: string) => string,
) {
  const log: string[] = []
  const step = async (name: string, res: Response, want: number) => {
    log.push(`${name}: ${res.status}`)
    if (res.status !== want) throw new Error(`${name} gave ${res.status}, wanted ${want}`)
    return res
  }
  const email = "alice@example.com"
  let password = "correct horse battery"

  await step("sign up", await b.post("/api/auth/sign-up/email", { name: "Alice", email, password }), 200)
  await step("sign in before verifying", await b.post("/api/auth/sign-in/email", { email, password }), 403)
  const verify = outbox.find((m) => m.kind === "verify" && m.to === email)!
  await step("verify email", await b.get(new URL(verify.url).pathname + new URL(verify.url).search), 302)
  await step("sign in", await b.post("/api/auth/sign-in/email", { email, password }), 200)
  await step("who am I", await b.get("/me"), 200)

  const enrol = await (await step("start two-factor", await b.post("/api/auth/two-factor/enable", { password }), 200)).json()
  await step("confirm two-factor", await b.post("/api/auth/two-factor/verify-totp", { code: codeFor(enrol.totpURI) }), 200)
  await step("sign out", await b.post("/api/auth/sign-out", {}), 200)
  await step("after sign out", await b.get("/me"), 401)

  const asked = await (await step("sign in again", await b.post("/api/auth/sign-in/email", { email, password }), 200)).json()
  log.push(`asked for a code: ${asked.twoFactorRedirect === true}`)
  await step("second factor", await b.post("/api/auth/two-factor/verify-totp", { code: codeFor(enrol.totpURI, 1) }), 200)
  await step("protected route", await b.post("/notes", { text: "hello" }), 201)

  await step("forgot password", await b.post("/api/auth/request-password-reset", { email, redirectTo: "/reset" }), 200)
  const reset = outbox.filter((m) => m.kind === "reset").at(-1)!
  password = "a new passphrase for alice"
  await step("reset password", await b.post("/api/auth/reset-password", { newPassword: password, token: reset.token }), 200)
  await step("old session is gone", await b.get("/me"), 401)
  await step("sign in with new password", await b.post("/api/auth/sign-in/email", { email, password }), 200)
  return log
}
// @end
