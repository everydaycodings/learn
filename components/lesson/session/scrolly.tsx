"use client"
// Level 2 figure: one cookie's life, in four stops. Every header and number comes from lib/session.ts.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { ABSOLUTE, IDLE, NAME, Store, USER, demoId, sessionHeader, logoutHeader, short } from "@/lib/session"
import "./session.css"

const ID = demoId(1)
const Row = ({ id, user, created, seen }: { id: string; user: string; created: number; seen: number }) => (
  <tr><td className="mono">{short(id)}</td><td>{user}</td><td className="num">{created}</td><td className="num">{seen}</td></tr>
)
const Table = ({ rows }: { rows: ReactNode }) => (
  <table className="ss-tbl">
    <caption>The server&apos;s table of sessions</caption>
    <thead><tr><th scope="col">id</th><th scope="col">user</th><th scope="col">created (s)</th><th scope="col">last seen (s)</th></tr></thead>
    <tbody>{rows ?? <tr><td colSpan={4} className="ss-empty">empty</td></tr>}</tbody>
  </table>
)
const Msg = ({ title, children, key_ }: { title: string; children: ReactNode; key_?: boolean }) => (
  <p className={key_ ? "ss-box ss-box--key" : "ss-box"}><b>{title}</b><span className="mono">{children}</span></p>
)

function Figure({ show }: { show: string; cycle: boolean }) {
  const s = new Store()
  s.create(USER, 0)
  if (show === "forget") {
    return (
      <div className="ss-fig">
        <Msg title="Request 1, from Alice">GET /inbox</Msg>
        <Msg title="Response">401 Not logged in</Msg>
        <Msg title="Request 2, a second later, from Alice">GET /inbox</Msg>
        <Msg title="Response">401 Not logged in</Msg>
        <Table rows={null} />
        <p className="u-cap">Without a cookie, every request looks like it came from a stranger.</p>
      </div>
    )
  }
  if (show === "set") {
    return (
      <div className="ss-fig">
        <Msg title="Request: Alice logs in">POST /login   alice + password</Msg>
        <Msg title="Response" key_>Set-Cookie: {sessionHeader(ID)}</Msg>
        <Table rows={<Row id={ID} user={USER} created={0} seen={0} />} />
        <p className="u-cap">The browser now holds a cookie named {NAME}. Its value is the id of the row.</p>
      </div>
    )
  }
  if (show === "send") {
    s.lookup(ID, 600)
    return (
      <div className="ss-fig">
        <Msg title="Request, ten minutes later (t = 600 s)" key_>GET /inbox   Cookie: {NAME}={ID}</Msg>
        <Msg title="Response">200 Alice&apos;s inbox</Msg>
        <Table rows={<Row id={ID} user={USER} created={0} seen={600} />} />
        <p className="u-cap">The browser added the Cookie header by itself. The server found the row and moved its last seen time to 600.</p>
      </div>
    )
  }
  const gone = s.lookup(ID, IDLE) // 1800 s of silence
  return (
    <div className="ss-fig">
      <Msg title={`Request after ${IDLE} s of silence (t = ${IDLE} s)`} key_>GET /inbox   Cookie: {NAME}={short(ID)}</Msg>
      <Msg title="Response">{gone === null ? "401 Not logged in. The row was removed." : "200"}</Msg>
      <Table rows={null} />
      <Msg title="Logging out sends">Set-Cookie: {logoutHeader()}</Msg>
      <p className="u-cap">The idle limit is {IDLE} s since the last use. The absolute limit is {ABSOLUTE} s since login.</p>
    </div>
  )
}
export function SessionScrolly({ children }: { children: ReactNode }) { return <Scrolly Figure={Figure}>{children}</Scrolly> }
