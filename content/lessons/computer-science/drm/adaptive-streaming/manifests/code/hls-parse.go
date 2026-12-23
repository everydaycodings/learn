// Read an HLS playlist: attribute lists with quoted commas, relative links, a master playlist and a media playlist, and bad input.
// Standard library only. Run with: go run hls-parse.go
package main

import (
	"errors"
	"fmt"
	"strconv"
	"strings"
)

var MASTER = `#EXTM3U
#EXT-X-VERSION:7
#EXT-X-INDEPENDENT-SEGMENTS
#EXT-X-SESSION-KEY:METHOD=SAMPLE-AES,URI="skd://7c745cac571cf7d74128e25c83c9a84e",KEYFORMAT="com.apple.streamingkeydelivery",KEYFORMATVERSIONS="1"
#EXT-X-STREAM-INF:BANDWIDTH=400000,AVERAGE-BANDWIDTH=330000,RESOLUTION=426x240,CODECS="avc1.42c01e,mp4a.40.2",FRAME-RATE=24.000
v240/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=800000,AVERAGE-BANDWIDTH=700000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2",FRAME-RATE=24.000
v360/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2800000,AVERAGE-BANDWIDTH=2400000,RESOLUTION=1280x720,CODECS="avc1.64001f,mp4a.40.2",FRAME-RATE=24.000
v720/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5000000,AVERAGE-BANDWIDTH=4300000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2",FRAME-RATE=24.000
v1080/index.m3u8
`
var MEDIA = `#EXTM3U
#EXT-X-VERSION:7
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:0
#EXT-X-PLAYLIST-TYPE:VOD
#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://7c745cac571cf7d74128e25c83c9a84e",KEYFORMAT="com.apple.streamingkeydelivery",KEYFORMATVERSIONS="1"
#EXT-X-MAP:URI="init.mp4"
#EXTINF:6.000,
seg_0.m4s
#EXTINF:6.000,
seg_1.m4s
#EXTINF:6.000,
seg_2.m4s
#EXTINF:6.000,
seg_3.m4s
#EXTINF:6.000,
seg_4.m4s
#EXTINF:6.000,
seg_5.m4s
#EXTINF:6.000,
seg_6.m4s
#EXTINF:6.000,
seg_7.m4s
#EXT-X-ENDLIST
`
var LIVE = `#EXTM3U
#EXT-X-VERSION:7
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:1200
#EXT-X-MAP:URI="init.mp4"
#EXTINF:6.000,
seg_1200.m4s
#EXTINF:6.000,
seg_1201.m4s
#EXTINF:6.000,
seg_1202.m4s
`

const masterURL = "https://cdn.example.com/lighthouse/hls/master.m3u8"
const mediaURL = "https://cdn.example.com/lighthouse/hls/v720/index.m3u8"

// @step attrs
func attr(list, name string) string {
	i := 0
	for i < len(list) {
		eq := strings.Index(list[i:], "=")
		if eq < 0 {
			break
		}
		eq += i
		quoted := eq+1 < len(list) && list[eq+1] == '"'
		start, stop, skip := eq+1, ",", 1
		if quoted {
			start, stop, skip = eq+2, `"`, 2
		}
		end := strings.Index(list[start:], stop) // @note A quoted value runs to its closing quote, so a comma inside it, as in CODECS="avc1.42c01e,mp4a.40.2", does not end it.
		if end < 0 {
			end = len(list)
		} else {
			end += start
		}
		if list[i:eq] == name {
			return list[start:end]
		}
		i = end + skip
	}
	return ""
}

// @end

// @step resolve
func schemeEnd(s string) int {
	if s == "" || !strings.ContainsRune("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", rune(s[0])) {
		return -1
	}
	for i := 1; i < len(s); i++ {
		if s[i] == ':' {
			return i
		}
		if !strings.ContainsRune("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+.-", rune(s[i])) {
			return -1
		}
	}
	return -1
}

func resolve(base, ref string) string {
	if schemeEnd(ref) >= 0 {
		return ref // @note A link that starts with a scheme such as https: or skd: is already complete.
	}
	b := schemeEnd(base)
	if b < 0 || !strings.HasPrefix(base[b:], "://") {
		return ref
	}
	hostEnd := b + 3
	for hostEnd < len(base) && !strings.ContainsRune("/?#", rune(base[hostEnd])) {
		hostEnd++
	}
	if strings.HasPrefix(ref, "//") {
		return base[:b+1] + ref
	}
	pathEnd := hostEnd
	for pathEnd < len(base) && !strings.ContainsRune("?#", rune(base[pathEnd])) {
		pathEnd++
	}
	path := base[hostEnd:pathEnd]
	if path == "" {
		path = "/"
	}
	cut := 0
	for cut < len(ref) && !strings.ContainsRune("?#", rune(ref[cut])) {
		cut++
	}
	merged := ref[:cut]
	if !strings.HasPrefix(ref, "/") {
		merged = path[:strings.LastIndex(path, "/")+1] + ref[:cut] // @note A link without a leading slash starts from the folder of the playlist that holds it.
	}
	var out []string
	segs := strings.Split(merged, "/")
	for i, s := range segs {
		last := i == len(segs)-1
		switch s {
		case ".":
			if last {
				out = append(out, "")
			}
		case "..": // @note Two dots mean go up one folder, but never above the root.
			if len(out) > 1 {
				out = out[:len(out)-1]
			}
			if last {
				out = append(out, "")
			}
		default:
			out = append(out, s)
		}
	}
	return base[:hostEnd] + strings.Join(out, "/") + ref[cut:]
}

// @end

// @step master
func playlistLines(text string) ([]string, error) {
	all := strings.Split(text, "\n")
	for i := range all {
		all[i] = strings.TrimSpace(all[i])
	}
	if all[0] != "#EXTM3U" {
		return nil, errors.New("not a playlist: the first line is not #EXTM3U") // @note Every playlist must start with #EXTM3U. An empty file or a web page fails here.
	}
	var out []string
	for _, l := range all[1:] {
		if l != "" {
			out = append(out, l)
		}
	}
	return out, nil
}

type variant struct {
	bandwidth               int
	resolution, codecs, uri string
}

func parseMaster(text, base string) ([]variant, string, error) {
	lines, err := playlistLines(text)
	if err != nil {
		return nil, "", err
	}
	var variants []variant
	sessionKey, pending, have := "", "", false
	for _, l := range lines {
		if strings.HasPrefix(l, "#EXT-X-STREAM-INF:") {
			pending, have = l[18:], true
		} else if strings.HasPrefix(l, "#EXT-X-SESSION-KEY:") {
			sessionKey = l[19:]
		} else if !strings.HasPrefix(l, "#") && have { // @note The line after a STREAM-INF tag is the address of that rendition's own playlist.
			bandwidth, err := strconv.Atoi(attr(pending, "BANDWIDTH"))
			if err != nil {
				return nil, "", errors.New("EXT-X-STREAM-INF without BANDWIDTH")
			}
			variants = append(variants, variant{bandwidth, attr(pending, "RESOLUTION"), attr(pending, "CODECS"), resolve(base, l)})
			have = false
		}
	}
	return variants, sessionKey, nil
}

// @end

// @step media
type segment struct {
	seq      int
	duration float64
	uri      string
}

func parseMedia(text, base string) (target, sequence int, ended bool, init string, segments []segment, err error) {
	lines, err := playlistLines(text)
	if err != nil {
		return
	}
	duration := -1.0
	for _, l := range lines {
		switch {
		case strings.HasPrefix(l, "#EXT-X-TARGETDURATION:"):
			target, _ = strconv.Atoi(l[22:])
		case strings.HasPrefix(l, "#EXT-X-MEDIA-SEQUENCE:"):
			sequence, _ = strconv.Atoi(l[22:])
		case strings.HasPrefix(l, "#EXT-X-MAP:"):
			init = resolve(base, attr(l[11:], "URI")) // @note For fragmented MP4 the map line names the init segment (ftyp and moov) that comes before every media segment.
		case strings.HasPrefix(l, "#EXTINF:"):
			duration, _ = strconv.ParseFloat(strings.Split(l[8:], ",")[0], 64)
		case l == "#EXT-X-ENDLIST":
			ended = true // @note No end tag means the stream is live: more segments will appear and the player must reload the playlist.
		case !strings.HasPrefix(l, "#") && duration >= 0:
			segments = append(segments, segment{sequence + len(segments), duration, resolve(base, l)}) // @note A segment's number is the playlist's media sequence plus its place in the list.
			duration = -1
		}
	}
	if target == 0 {
		err = errors.New("media playlist without EXT-X-TARGETDURATION")
	}
	return
}

// @end

func vodOrLive(ended bool) string {
	if ended {
		return "vod"
	}
	return "live"
}

func main() {
	variants, key, _ := parseMaster(MASTER, masterURL)
	fmt.Printf("variants %d\n", len(variants))
	for _, v := range variants {
		fmt.Printf("  %d %s %s %s\n", v.bandwidth, v.resolution, v.codecs, v.uri)
	}
	keyformat := attr(key, "KEYFORMAT")
	if keyformat == "" {
		keyformat = "identity"
	}
	fmt.Printf("session key: %s %s %s\n", attr(key, "METHOD"), attr(key, "URI"), keyformat)
	target, sequence, ended, init, segs, _ := parseMedia(MEDIA, mediaURL)
	total := 0.0
	for _, s := range segs {
		total += s.duration
	}
	fmt.Printf("media: target %d sequence %d %s segments %d total %.3fs\n", target, sequence, vodOrLive(ended), len(segs), total)
	fmt.Printf("init %s\n", init)
	for _, s := range []segment{segs[0], segs[len(segs)-1]} {
		fmt.Printf("seg %d %.3f %s\n", s.seq, s.duration, s.uri)
	}
	_, lseq, lend, _, lsegs, _ := parseMedia(LIVE, mediaURL)
	fmt.Printf("live: sequence %d to %d %s\n", lseq, lsegs[len(lsegs)-1].seq, vodOrLive(lend))
	for _, c := range [][2]string{{"empty", ""}, {"no tag", "#EXT-X-VERSION:7\nseg.m4s\n"}, {"no bandwidth", "#EXTM3U\n#EXT-X-STREAM-INF:CODECS=\"avc1.42c01e,mp4a.40.2\"\nv.m3u8\n"}} {
		if _, _, err := parseMaster(c[1], masterURL); err != nil {
			fmt.Printf("%s: error %s\n", c[0], err)
		} else {
			fmt.Printf("%s: ok\n", c[0])
		}
	}
}
