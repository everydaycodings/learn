// Shared numbers for the figures: the real test clip (fragmented), the same clip as a plain MP4, and a plain-language note per box type.
// Everything is read by lib/fmp4.ts from the embedded bytes; nothing here is typed in by hand except the notes.
import { child, readMovie, readSampleTable, readTree, type Box, type Node } from "@/lib/fmp4"
import { FIXTURE_BASE64, PLAIN_BASE64 } from "./fixture"

const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export const FILE = decode(FIXTURE_BASE64)
export const PLAIN = decode(PLAIN_BASE64)
export const TREE = readTree(FILE).nodes
export const PLAIN_TREE = readTree(PLAIN).nodes
export const MOVIE = readMovie(FILE)
export const TIMESCALE = MOVIE.timescales[1]
export const TABLE = readSampleTable(PLAIN, child(child(child(child(PLAIN_TREE[3], "trak"), "mdia"), "minf"), "stbl")!)

export const hex2 = (n: number) => n.toString(16).padStart(2, "0")
export const byteAt = (f: Uint8Array, box: Box, i: number) => f[box.start + i]
export const pathTo = (nodes: Node[], type: string): Node | undefined => {
  for (const n of nodes) {
    if (n.type === type) return n
    const hit = pathTo(n.children, type)
    if (hit) return hit
  }
  return undefined
}

// One plain sentence per box type. The words are ours; the facts (which box holds what) are checked by the walker on the clip.
export const INFO: Record<string, string> = {
  ftyp: "File type. Names the brand of the file (iso5 here), so a player knows what rules to expect.",
  moov: "Movie. Holds everything that describes the tracks: how long a tick is, what each track is, which codec. It holds no pictures.",
  mvhd: "Movie header. The clock for the whole movie: its own timescale and total duration.",
  trak: "One track. This file has one, the video. A film with sound has a second trak for the audio.",
  tkhd: "Track header. Gives the track its number (1 here) and, for video, its picture size.",
  mdia: "Media. Holds the details of the track's samples.",
  mdhd: "Media header. The timescale of this track: how many ticks make one second.",
  hdlr: "Handler. Says what kind of track this is. The four letters inside are vide, for video.",
  minf: "Media information. Holds the sample description and the sample table.",
  vmhd: "Video media header. A few video-only settings.",
  dinf: "Data information. Says where the samples are stored: here, in this same file.",
  dref: "Data reference. The list of places the samples may come from (one: this file).",
  stbl: "Sample table. In a plain MP4 it lists every sample. In a fragmented file it is kept but empty.",
  stsd: "Sample description. The codec setup: avc1 here, which is H.264 video.",
  stts: "Sample times: how long each sample lasts. Empty in a fragmented file.",
  stss: "Sync samples: which samples a player can start playing from.",
  stsc: "Sample to chunk: how samples are grouped into chunks. Empty in a fragmented file.",
  stsz: "Sample sizes: one number per sample. Empty in a fragmented file.",
  stco: "Chunk offsets: where each chunk starts in the file. Empty in a fragmented file.",
  mvex: "Movie extends. A flag in the shape of a box: it tells the player that fragments will follow.",
  trex: "Track extends. The defaults a fragment may leave out: duration, size and flags of a sample.",
  udta: "User data. Extra labels; here the name of the tool that wrote the file.",
  free: "Free space. A box with nothing to read. Players skip it by its size.",
  moof: "Movie fragment. The directory of one fragment: which samples follow, how big each is and when they play.",
  mfhd: "Movie fragment header. The fragment's sequence number, counting up from 1.",
  traf: "Track fragment. The directory for one track inside this fragment.",
  tfhd: "Track fragment header. The track number and the defaults for this fragment's samples.",
  tfdt: "Track fragment decode time. The time of the fragment's first sample, in ticks.",
  trun: "Track run. The list of samples: how many, how big, and where their bytes start.",
  mdat: "Media data. The compressed pictures themselves, one sample after another. A header, then bytes.",
  mfra: "Movie fragment random access. An optional index of the fragments, for jumping around in a file.",
  tfra: "Track fragment random access. The index entries of one track.",
  mfro: "Movie fragment random access offset. Says how long mfra is, so it can be found from the end of the file.",
}
export const info = (type: string) => INFO[type] ?? "A box this lesson does not use. A player that does not know the type skips it by its size."
