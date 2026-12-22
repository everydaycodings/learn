// Build a Set-Cookie header value: name=value, then Max-Age, Path=/, and each flag that is on, separated by "; ". sameSite "" leaves SameSite out.
function setCookie(name: string, value: string, maxAge: number, secure: boolean, httpOnly: boolean, sameSite: string): string {
  let h = `${name}=${value}; Max-Age=${maxAge}; Path=/`
  return h // not finished: add Secure, HttpOnly and SameSite when they are asked for
}
