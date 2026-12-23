// Name every unsafe setting, in this order: secret, mode, url, origins. An empty list means the server may start.
function checkConfig(env: { secret: string; nodeEnv: string; baseUrl: string; origins: string[] }): string[] {
  const found: string[] = []
  if (env.secret.length < 32) found.push("secret")
  if (env.nodeEnv !== "production") found.push("mode")
  if (!env.baseUrl.startsWith("https://")) found.push("url")
  if (env.origins.some((o) => o.includes("*") || !o.startsWith("https://"))) found.push("origins")
  return found
}
