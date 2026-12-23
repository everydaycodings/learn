"use client"
// Level 2 figure: the boxes of a protected file, then pssh, tenc, senc and the counter, each with the real bytes from lib/cencbox.ts.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { ENCRYPTED, ENTRIES, IV0, PSSH_COMMON, SENC, SINF, counterBlock, toHex } from "@/lib/cencbox"
import { CellLegend, Fields, SampleCells, type Field } from "./parts"
import "./cencbox.css"

const h = (b: number[], from: number, to: number) => toHex(b.slice(from, to))
const TENC = SINF.slice(48, 80)

const PSSH_ROWS: Field[] = [
  { hex: h(PSSH_COMMON, 0, 4), name: "size", note: "52 bytes, the whole box" },
  { hex: h(PSSH_COMMON, 4, 8), name: "type", note: "the letters pssh" },
  { hex: h(PSSH_COMMON, 8, 12), name: "version and flags", note: "version 1, so a key ID list follows" },
  { hex: h(PSSH_COMMON, 12, 28), name: "SystemID", note: "1077efec-c0b2-4d02-ace3-3c1e52e2fb4b, the W3C common system" },
  { hex: h(PSSH_COMMON, 28, 32), name: "KID_count", note: "1 key ID" },
  { hex: h(PSSH_COMMON, 32, 48), name: "the key ID", note: "7c745cac…a84e, the same value as in tenc", key: true },
  { hex: h(PSSH_COMMON, 48, 52), name: "DataSize", note: "0: no data for this system" },
]
const TENC_ROWS: Field[] = [
  { hex: h(TENC, 0, 4), name: "size", note: "32 bytes" },
  { hex: h(TENC, 4, 8), name: "type", note: "the letters tenc" },
  { hex: h(TENC, 8, 12), name: "version and flags", note: "version 0" },
  { hex: h(TENC, 12, 14), name: "reserved", note: "unused here; version 1 puts the 'cbcs' pattern here" },
  { hex: h(TENC, 14, 15), name: "default_isProtected", note: "1: samples are encrypted" },
  { hex: h(TENC, 15, 16), name: "default_Per_Sample_IV_Size", note: "8: each sample brings an 8-byte IV" },
  { hex: h(TENC, 16, 32), name: "default_KID", note: "the key ID of the key that unlocks the samples", key: true },
]
const SENC_ROWS: Field[] = [
  { hex: h(SENC, 0, 8), name: "size and type", note: "82 bytes, the letters senc" },
  { hex: h(SENC, 8, 12), name: "version and flags", note: "flag 2 set: each entry has subsamples" },
  { hex: h(SENC, 12, 16), name: "sample_count", note: "3 samples" },
  { hex: h(SENC, 16, 24), name: "sample 0: IV", note: "8 bytes, used only for this sample" },
  { hex: h(SENC, 24, 26), name: "subsample_count", note: "2 subsamples" },
  { hex: h(SENC, 26, 32), name: "subsample 0", note: "BytesOfClearData 5, BytesOfProtectedData 21" },
  { hex: h(SENC, 32, 38), name: "subsample 1", note: "BytesOfClearData 5, BytesOfProtectedData 19" },
]

function Tree() {
  return (
    <div className="cx-fig">
      <p className="cx-h">The boxes of a protected file</p>
      <ul className="cx-tree" aria-label="Box tree of a protected fragmented MP4">
        <li><code>ftyp</code> file type</li>
        <li><code>moov</code> movie header, the init segment
          <ul>
            <li><code>trak … stsd</code> the sample descriptions
              <ul>
                <li className="is-hot"><code>encv</code> was avc1: video that is encrypted
                  <ul>
                    <li><code>avcC</code> how to decode the video</li>
                    <li className="is-hot"><code>sinf</code> protection information
                      <ul>
                        <li><code>frma</code> original format: avc1</li>
                        <li><code>schm</code> scheme: cenc</li>
                        <li><code>schi → tenc</code> default key ID, IV size</li>
                      </ul>
                    </li>
                  </ul>
                </li>
              </ul>
            </li>
            <li className="is-hot is-key"><code>pssh</code> one per DRM system, as many as you like</li>
          </ul>
        </li>
        <li><code>moof</code> one per media segment
          <ul>
            <li><code>traf → tfhd, tfdt, trun</code> where the samples are</li>
            <li className="is-hot"><code>saiz, saio, senc</code> IVs and subsamples</li>
          </ul>
        </li>
        <li><code>mdat</code> the samples, with their protected bytes encrypted</li>
      </ul>
    </div>
  )
}

function Counter() {
  const iv = ENTRIES[0].iv
  return (
    <div className="cx-fig">
      <p className="cx-h">Sample 0: the protected bytes use one keystream</p>
      <div className="cx-stp">
        <p><span className="cx-stp-l">IV</span><span className="mono">{IV0}</span></p>
        {[0, 1, 2].map((n) => (
          <p key={n}><span className="cx-stp-l">block {n}</span><span className="mono">{toHex(counterBlock(iv, n))}</span></p>
        ))}
      </div>
      <SampleCells bytes={ENCRYPTED[0]} subsamples={ENTRIES[0].subsamples} state="locked" blocks label="Sample 0, 50 bytes. The protected bytes are numbered in blocks of 16 of keystream: b0, b1, b2." />
      <CellLegend state="locked" />
      <p className="u-cap">b0, b1 and b2 mark where each 16-byte block of keystream starts along the 40 protected bytes. The second subsample starts in the middle of b1.</p>
    </div>
  )
}

function Figure({ show }: { show: string; cycle: boolean }): ReactNode {
  if (show === "tree") return <Tree />
  if (show === "pssh") return <div className="cx-fig"><p className="cx-h">A pssh box, byte by byte</p><Fields rows={PSSH_ROWS} label="Fields of the pssh box" /></div>
  if (show === "tenc") return <div className="cx-fig"><p className="cx-h">A tenc box, byte by byte</p><Fields rows={TENC_ROWS} label="Fields of the tenc box" /></div>
  if (show === "senc") {
    return (
      <div className="cx-fig">
        <p className="cx-h">The start of senc, and what it points at</p>
        <Fields rows={SENC_ROWS} label="Fields of the start of the senc box" />
        <SampleCells bytes={ENCRYPTED[0]} subsamples={ENTRIES[0].subsamples} state="locked" label="Sample 0 as stored: 5 clear bytes, 21 protected, 5 clear, 19 protected" />
        <CellLegend state="locked" />
      </div>
    )
  }
  return <Counter />
}

export function CencboxScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
