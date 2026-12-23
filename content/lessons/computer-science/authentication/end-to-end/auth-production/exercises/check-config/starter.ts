// Name every unsafe setting, in this order: secret, mode, url, origins. An empty list means the server may start.
function checkConfig(env: { secret: string; nodeEnv: string; baseUrl: string; origins: string[] }): string[] {
  const found: string[] = []
  if (env.secret.length < 32) found.push("secret")
  if (env.nodeEnv !== "production") found.push("mode")
  if (!env.baseUrl.startsWith("https://")) found.push("url")
  // not finished: a trusted origin must be an exact https address, so what makes one unsafe?
  return found
}
