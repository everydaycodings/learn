"use client"
// Level 2: four pictures that change as the text scrolls: software CDM, the secure world, the chain of trust, the video path.
import type { ReactNode } from "react"
import { Scrolly } from "../scrolly"
import { Chip, World } from "./parts"
import "./seclevel.css"

function Software() {
  return (
    <div className="sl-worlds">
      <World title="One world: everything the owner runs">
        <Chip name="Browser and player" note="asks for a license, receives the response" />
        <Chip name="Software CDM" note="a program in the same memory space as the owner's other programs" />
        <Chip tone="key" name="Content key in memory" note="amber: a secret, readable by anything that may read this program's memory" />
        <Chip tone="data" name="Decrypted frames in memory" note="blue: readable video, passed on to the screen" />
      </World>
      <World title="Who can look at that memory">
        <Chip name="The owner" note="can run tools on their own device" />
        <Chip name="The operating system" note="and any program or driver it runs" />
        <Chip name="So the secret rests on obscurity" note="the code is hard to read, not out of reach. That is what level L3 means." />
      </World>
    </div>
  )
}
function Secure() {
  return (
    <div className="sl-worlds">
      <World title="Normal world: Android, Windows, the player">
        <Chip name="Player and operating system" note="can start playback and hand over encrypted bytes" />
        <Chip tone="lock" name="Encrypted video, in" note="red: still locked here" />
        <Chip tone="off" name="Content key" note="not here. This world cannot read the secure world's memory." />
        <Chip name="Status, out" note="for example: playing, or refused" />
      </World>
      <World title="Secure world: the trusted execution environment" secure>
        <Chip name="CDM and its small trusted OS" note="separate code, started by the secure boot chain" />
        <Chip tone="key" name="Content key" note="amber: a secret that never leaves this world" />
        <Chip tone="data" name="Decrypted video" note="blue: stays in memory marked secure" />
      </World>
    </div>
  )
}
function Chain() {
  return (
    <ol className="sl-chain" aria-label="The secure boot chain, in the order it starts">
      <li><span><b>Boot ROM.</b> Code written into the chip at the factory. It cannot be changed, and it holds the first public key to trust.</span></li>
      <li><span><b>Bootloader.</b> The ROM checks its signature before running it. A changed bootloader is not started.</span></li>
      <li><span><b>Secure world.</b> The bootloader checks the trusted OS and the CDM in the same way, then starts them.</span></li>
      <li><span><b>Normal world.</b> The operating system starts last, and cannot reach what is below it.</span></li>
    </ol>
  )
}
function Path() {
  return (
    <ul className="sl-path" aria-label="Where a frame travels, for software and hardware levels">
      <li>
        <span className="sl-row-name">L3: software</span>
        <span className="sl-row">
          <Chip tone="lock" name="Encrypted" note="in the player" />
          <Chip tone="key" name="Decrypt" note="in software" />
          <Chip tone="data" name="Frames" note="in ordinary memory" />
          <Chip name="Screen" />
        </span>
      </li>
      <li>
        <span className="sl-row-name">L1: hardware</span>
        <span className="sl-row">
          <Chip tone="lock" name="Encrypted" note="in the player" />
          <Chip tone="key" name="Decrypt" note="secure world" />
          <Chip tone="data" name="Frames" note="secure memory only" />
          <Chip name="Screen" note="through a protected cable" />
        </span>
      </li>
    </ul>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  if (show === "secure") return <div className="u-panel"><Secure /></div>
  if (show === "chain") return <div className="u-panel"><Chain /></div>
  if (show === "path") return <div className="u-panel"><Path /></div>
  return <div className="u-panel"><Software /></div>
}

export function SeclevelScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
