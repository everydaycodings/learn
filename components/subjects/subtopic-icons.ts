import type { Icon } from "@phosphor-icons/react"
import {
  Bug, Cake, Certificate, Clock, FilmStrip, Fingerprint, Handshake, Key, Keyhole, Package, Signpost, Stack, WaveSine, Waveform,
} from "@phosphor-icons/react/dist/ssr"

/** One icon per subtopic so sibling cards are told apart at a glance. */
export const SUBTOPIC_ICONS: Record<string, Icon> = {
  symmetric: Key,
  "public-key": Keyhole,
  hashing: Fingerprint,
  cenc: Package,
  "license-flow": Certificate,
  "adaptive-streaming": FilmStrip,
  tls: Handshake,
  dns: Signpost,
  "virtual-memory": Stack,
  "memory-bugs": Bug,
  modular: Clock,
  collisions: Cake,
  sampling: Waveform,
  fourier: WaveSine,
}
