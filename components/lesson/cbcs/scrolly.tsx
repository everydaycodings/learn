"use client"
// Level 2 figure: the CBC chain over the encrypted blocks, the pattern, the restart at the IV, the tenc fields, who plays what. Values from lib/cbcs.ts.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { CONST_IV, ENCRYPTED, KEY, ENTRIES, LONG, TENC1, cbcsRuns, VIDEO_PATTERN, buildTenc1, cbcsSample, text, toHex } from "@/lib/cbcs"
import { BlockBar, BlockLegend, ByteCells, Fields, lockedBytes, type Field } from "./parts"
import "./cbcs.css"

const SIZE = LONG.body.length
const LONG_ENC = cbcsSample(LONG.bytes, KEY, CONST_IV, LONG.subsamples, VIDEO_PATTERN, "encrypt")
const P = (n: number) => LONG.bytes.slice(5 + 16 * n, 21 + 16 * n)
const C = (n: number) => LONG_ENC.slice(5 + 16 * n, 21 + 16 * n)
const short = (b: number[]) => `${toHex(b.slice(0, 6))}…`

function Chain() {
  return (
    <div className="cs-fig">
      <p className="cs-h">The chain over a slice: blocks 0 and 10 of {SIZE} bytes</p>
      <ul className="cs-chain" aria-label="CBC chain over the encrypted blocks">
        <li className="cs-link"><b>IV, from tenc</b><span className="mono cs-iv">{toHex(CONST_IV)}</span></li>
        <li className="cs-link"><b>block 0 is encrypted</b><span className="mono">“{text(P(0))}” XOR the IV, then AES, gives {short(C(0))}</span></li>
        <li className="cs-link is-skip"><b>blocks 1 to 9 are clear</b><span className="u-cap">Copied as they are. They take no part in the chain.</span></li>
        <li className="cs-link"><b>block 10 is encrypted</b><span className="mono">“{text(P(10))}” XOR {short(C(0))} (block 0&apos;s ciphertext, not block 9), then AES, gives {short(C(10))}</span></li>
        <li className="cs-link is-skip"><b>blocks 11 to 19 are clear</b><span className="u-cap">Then block 20 is chained to block 10&apos;s ciphertext, and so on.</span></li>
      </ul>
    </div>
  )
}

function Pattern() {
  return (
    <div className="cs-fig">
      <p className="cs-h">1:9 over {SIZE} bytes: 25 whole blocks and 7 bytes</p>
      <BlockBar size={SIZE} pattern={VIDEO_PATTERN} state="locked" label="Blocks 0, 10 and 20 are encrypted. The other 22 whole blocks and the 7 bytes at the end are clear." />
      <BlockLegend state="locked" />
      <p className="u-cap">Runs of {cbcsRuns(SIZE, VIDEO_PATTERN).map(([a, b]) => `${a} to ${b}`).join(", ")} bytes of the payload are encrypted: 3 blocks, 48 bytes.</p>
    </div>
  )
}

function Restart() {
  const e = ENTRIES[0].subsamples!
  const sample = ENCRYPTED[0]
  const locked = lockedBytes(sample.length, e, (n) => cbcsRuns(n, VIDEO_PATTERN))
  const first = (s: number) => text(cbcsSample(sample, KEY, CONST_IV, e, VIDEO_PATTERN, "decrypt").slice(s, s + 16))
  return (
    <div className="cs-fig">
      <p className="cs-h">Sample 0: two subsamples, two chains</p>
      <ByteCells bytes={sample} locked={locked} state="locked" label="Sample 0, 50 bytes: 5 clear, 16 encrypted, 5 clear, 5 clear, 16 encrypted, 3 clear" />
      <BlockLegend state="locked" partial={false} />
      <ul className="cs-chain" aria-label="Where each chain starts">
        <li className="cs-link"><b>subsample 0, block at byte 5</b><span className="mono">“{first(5)}” chained to the IV <span className="cs-iv">{toHex(CONST_IV).slice(0, 8)}…</span></span></li>
        <li className="cs-link"><b>subsample 1, block at byte 31</b><span className="mono">“{first(31)}” chained to the same IV <span className="cs-iv">{toHex(CONST_IV).slice(0, 8)}…</span></span></li>
      </ul>
    </div>
  )
}

const T = buildTenc1(TENC1)
const h = (a: number, b: number) => toHex(T.slice(a, b))
const TENC_ROWS: Field[] = [
  { hex: h(0, 4), name: "size", note: "49 bytes (version 0 had 32)" },
  { hex: h(4, 8), name: "type", note: "the letters tenc" },
  { hex: h(8, 12), name: "version and flags", note: "version 1: the pattern is present", isNew: true },
  { hex: h(12, 13), name: "reserved", note: "unused" },
  { hex: h(13, 14), name: "crypt and skip", note: "0x19: crypt_byte_block 1 in the high 4 bits, skip_byte_block 9 in the low 4", isNew: true },
  { hex: h(14, 15), name: "default_isProtected", note: "1: samples are encrypted" },
  { hex: h(15, 16), name: "default_Per_Sample_IV_Size", note: "0: samples carry no IV of their own", isNew: true },
  { hex: h(16, 32), name: "default_KID", note: "the key ID, as before", key: true },
  { hex: h(32, 33), name: "default_constant_IV_size", note: "16 bytes", isNew: true },
  { hex: h(33, 49), name: "default_constant_IV", note: "the IV for every sample of the track", key: true, isNew: true },
]

function Tenc() {
  return (
    <div className="cs-fig">
      <p className="cs-h">A version 1 tenc box, byte by byte</p>
      <Fields rows={TENC_ROWS} label="Fields of the version 1 tenc box" />
      <p className="u-cap">The bold-edged rows are new or changed since the version 0 box of the previous lesson.</p>
    </div>
  )
}

function Support() {
  return (
    <div className="cs-fig">
      <p className="cs-h">Who plays which scheme</p>
      <div className="cs-scroll">
        <table className="cs-tbl">
          <caption>As each vendor documents it; what a given device does depends on its model and software version.</caption>
          <thead><tr><th scope="col">Player</th><th scope="col">cenc</th><th scope="col">cbcs</th></tr></thead>
          <tbody>
            <tr><th scope="row">HLS with fMP4 (FairPlay)</th><td>SAMPLE-AES-CTR, as the HLS draft defines it</td><td>SAMPLE-AES</td></tr>
            <tr><th scope="row">Widevine</th><td>all the platforms Google lists</td><td>Android 7 and later, Chrome desktop, ChromeOS, Chromecast, smart TVs</td></tr>
            <tr><th scope="row">PlayReady</th><td>yes</td><td>client version 4.0 and later, optional</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }): ReactNode {
  if (show === "chain") return <Chain />
  if (show === "pattern") return <Pattern />
  if (show === "restart") return <Restart />
  if (show === "tenc") return <Tenc />
  return <Support />
}

export function CbcsScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
