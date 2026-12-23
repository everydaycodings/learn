// Runs the Better Auth example by hand. Needs the listings copied into src/ first: sh ../check.sh authconfig authroutes
//   BETTER_AUTH_SECRET=$(openssl rand -base64 32) node server.ts
// The cookies are Secure and named __Host-, so use https (a reverse proxy) or a browser that treats localhost as secure.
import { serve } from "@hono/node-server"
import { createAuth, openDatabase } from "./src/authconfig.ts"
import { createApp } from "./src/authroutes.ts"

const baseURL = process.env.BASE_URL ?? "http://localhost:3000"
const secret = process.env.BETTER_AUTH_SECRET
if (!secret) throw new Error("set BETTER_AUTH_SECRET to 32 random bytes, for example: openssl rand -base64 32")
const auth = await createAuth({
  baseURL, secret, db: openDatabase(process.env.DB_FILE ?? "auth-node.db"),
  sendMail: async (m) => console.log(`[mail to ${m.to}] ${m.kind}: ${m.url}`), // the example prints the link; a real sender sends it
})
serve({ fetch: createApp(auth, baseURL).fetch, port: Number(new URL(baseURL).port || 3000) })
console.log(`listening on ${baseURL}`)
