// Is the origin the browser reported one we expect? An origin is the scheme, host and port, such as https://shop.example.
function originOk(origin: string, allowed: string[]): boolean {
  return allowed.includes(origin)
}
