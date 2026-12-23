"use client"
// The HLS listing on the generic step player: an attribute list, a link, the master playlist and a media playlist, with two inputs you can change.
import { useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { MASTER, MASTER_URL, MEDIA, MEDIA_URL, attr, parseAttrs, parseAttrsNaive, parseMaster, parseMedia, resolve } from "@/lib/manifest"
import type { CodeListing } from "@/lib/lesson-types"
import { StepPlayer, type PlayerStep } from "../step-player"
import "./mn.css"

const LIST = 'BANDWIDTH=400000,CODECS="avc1.42c01e,mp4a.40.2",FRAME-RATE=24.000'
const REF = "../v360/index.m3u8"

export function ManifestStepper({ listings }: { listings: CodeListing[] }) {
  const [list, setList] = useState(LIST)
  const [name, setName] = useState("CODECS")
  const [ref, setRef] = useState(REF)

  const steps: PlayerStep[] = useMemo(() => {
    const pairs = parseAttrs(list)
    const naive = parseAttrsNaive(list)
    const master = parseMaster(MASTER, MASTER_URL)
    const media = parseMedia(MEDIA, MEDIA_URL)
    const found = pairs.some(([k]) => k === name)
    return [
      {
        title: "Find one attribute",
        region: "attrs",
        figure: (
          <div className="mn-stp">
            {pairs.map(([k, v]) => <p key={k}><span className="mn-stp-l">{k}</span><span className="mono">{v}</span></p>)}
            <p className="u-verdict" role="status">{found ? `${name} is ${attr(pairs, name)}` : `${name} is not in the list, so the answer is an empty string.`}</p>
          </div>
        ),
        text: <p>The list is read left to right. A value that starts with a double quote ends at the next double quote, so commas inside it stay in the value. Splitting on every comma would have given {naive.length} pieces instead of {pairs.length}. Change the list under the stepper to try it.</p>,
      },
      {
        title: "Turn a link into an address",
        region: "resolve",
        figure: (
          <div className="mn-stp">
            <p><span className="mn-stp-l">playlist</span><span className="mono">{MEDIA_URL}</span></p>
            <p><span className="mn-stp-l">line</span><span className="mono">{ref}</span></p>
            <p><span className="mn-stp-l">address</span><span className="mono">{resolve(MEDIA_URL, ref)}</span></p>
          </div>
        ),
        text: <p>A line that starts with a scheme such as https: or skd: is already complete. A line starting with / counts from the root of the site. Anything else starts from the folder that holds the playlist, and ../ goes up one folder.</p>,
      },
      {
        title: "Read the master playlist",
        region: "master",
        figure: (
          <div className="mn-stp">
            {master.variants.map((v) => <p key={v.uri}><span className="mn-stp-l">{v.resolution}</span><span className="mono">{v.bandwidth} bit/s, {v.codecs}</span></p>)}
            <p><span className="mn-stp-l">key</span><span className="mono">{master.sessionKey!.method} {master.sessionKey!.uri}</span></p>
          </div>
        ),
        text: <p>Each STREAM-INF line is followed by the address of that rendition&apos;s own playlist. Four renditions here, and one session key line that tells the player early which protection it will need.</p>,
      },
      {
        title: "Read a media playlist",
        region: "media",
        figure: (
          <div className="mn-stp">
            <p><span className="mn-stp-l">init</span><span className="mono">{media.map}</span></p>
            {[media.segments[0], media.segments[media.segments.length - 1]].map((s) => <p key={s.seq}><span className="mn-stp-l">segment {s.seq}</span><span className="mono">{s.duration.toFixed(3)} s {s.uri}</span></p>)}
            <p className="u-verdict" role="status">{media.segments.length} segments, {media.segments.reduce((a, s) => a + s.duration, 0).toFixed(1)} seconds, {media.endList ? "finished: an on-demand film" : "no end tag: live"}.</p>
          </div>
        ),
        text: <p>The init segment comes from the map line. Each segment&apos;s number is the media sequence plus its place in the list. The end tag is what tells a player the stream is finished.</p>,
      },
    ]
  }, [list, name, ref])

  const header = (
    <>
      <div className="u-field">
        <label htmlFor="mn-list">Attribute list</label>
        <input id="mn-list" className="mono" value={list} maxLength={120} onChange={(e) => setList(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="u-field">
        <label htmlFor="mn-name">Attribute to find</label>
        <input id="mn-name" className="mono" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="u-field">
        <label htmlFor="mn-ref">A line from the playlist</label>
        <input id="mn-ref" className="mono" value={ref} maxLength={80} onChange={(e) => setRef(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="sp-wide">
        <button type="button" className="u-link" onClick={() => { setList(LIST); setName("CODECS"); setRef(REF) }} disabled={list === LIST && name === "CODECS" && ref === REF}><ArrowCounterClockwise size={14} aria-hidden /> Put the examples back</button>
      </div>
    </>
  )
  return <StepPlayer label="Reading an HLS playlist step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: attribute values, link joining, the master and media playlists of Lighthouse" />
}
