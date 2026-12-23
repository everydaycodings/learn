// Return the index of the first candidate configuration that the key system can satisfy, or -1. A candidate needs a supported initDataType (if it lists any), at least one capability in total, and a supported content type in each non-empty capability list.
function pickConfig(configs: Config[]): number {
  return configs.findIndex((c) => {
    const init = c.initDataTypes ?? []
    const audio = c.audioCapabilities ?? []
    const video = c.videoCapabilities ?? []
    if (init.length > 0 && !init.some((t) => INIT_TYPES.includes(t))) return false
    if (audio.length === 0 && video.length === 0) return false
    if (audio.length > 0 && !audio.some((a) => CONTENT_TYPES.includes(a.contentType))) return false
    if (video.length > 0 && !video.some((v) => CONTENT_TYPES.includes(v.contentType))) return false
    return true
  })
}
