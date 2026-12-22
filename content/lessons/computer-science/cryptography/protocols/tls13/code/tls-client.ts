// A real TLS 1.3 client with certificate checking switched on, talking to a server on this computer (127.0.0.1), so no network is needed.
// Node 24 has no certificate maker, so one step runs the `openssl` command-line tool for a one-day test certificate. Run with: node tls-client.ts
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync } from "node:fs"
import { createServer, connect, type TLSSocket } from "node:tls"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { AddressInfo } from "node:net"

// @step certificate
const folder = mkdtempSync(join(tmpdir(), "tls-"))
execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-days", "1", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost", "-keyout", join(folder, "key.pem"), "-out", join(folder, "cert.pem")], { stdio: "ignore" }) // @note A self-signed certificate: its issuer is itself, and the subjectAltName lists the one name it is good for. Only a client told to trust this exact certificate will accept it.
const cert = readFileSync(join(folder, "cert.pem"))
const key = readFileSync(join(folder, "key.pem"))
// @end

// @step server
const server = createServer({ key, cert, minVersion: "TLSv1.3" }, (socket) => { // @note The server only speaks TLS 1.3.
  socket.on("data", (d) => socket.end("echo " + d))
  socket.on("error", () => {}) // the client walked away during the handshake
})
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done)) // @note Port 0 means "any free port". Only this computer can connect to 127.0.0.1.
const port = (server.address() as AddressInfo).port
// @end

// @step client
function ask(servername: string, ca?: Buffer): Promise<{ version: string | null; reply: string }> {
  return new Promise((resolve, reject) => {
    const socket: TLSSocket = connect({ host: "127.0.0.1", port, servername, ca, minVersion: "TLSv1.3" }, () => { // @note servername is the name the user asked for, and Node checks it against the certificate. ca is the certificate we trust; without it Node uses its built-in list of roots. rejectUnauthorized stays at its default, true.
      socket.write("hello from the client")
    })
    let reply = ""
    socket.on("data", (d) => (reply += d))
    socket.on("end", () => resolve({ version: socket.getProtocol(), reply }))
    socket.on("error", reject)
  })
}
const ok = await ask("localhost", cert)
console.log("version:", ok.version === "TLSv1.3" ? "TLS 1.3" : ok.version)
console.log("reply:", ok.reply)
// @end

// @step refusals
async function refused(servername: string, ca?: Buffer): Promise<string> {
  try {
    await ask(servername, ca)
    return "accepted"
  } catch {
    return "rejected" // @note Any certificate problem arrives as an error here: wrong name, unknown issuer, expired.
  }
}
console.log("wrong name:", await refused("wrong.example", cert)) // @note Same certificate, same key, but the name asked for is not in it.
console.log("unknown issuer:", await refused("localhost")) // @note Nothing says to trust this certificate, so a self-made one is refused.
server.close()
// @end
