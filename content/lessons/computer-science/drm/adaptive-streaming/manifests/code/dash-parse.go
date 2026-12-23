// Read a DASH manifest (MPD): a small XML reader, templates and timelines, and the content protection elements.
// Standard library only. Run with: go run dash-parse.go
package main

import (
	"errors"
	"fmt"
	"math"
	"net/url"
	"strconv"
	"strings"
)

var MPD = `<?xml version="1.0" encoding="UTF-8"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" xmlns:cenc="urn:mpeg:cenc:2013" profiles="urn:mpeg:dash:profile:isoff-live:2011" type="static" mediaPresentationDuration="PT48S" minBufferTime="PT4S">
  <Period id="1" start="PT0S">
    <AdaptationSet contentType="video" mimeType="video/mp4" segmentAlignment="true" startWithSAP="1">
      <ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cbcs" cenc:default_KID="7c745cac-571c-f7d7-4128-e25c83c9a84e"/>
      <ContentProtection schemeIdUri="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"/>
      <ContentProtection schemeIdUri="urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95"/>
      <SegmentTemplate timescale="1000" duration="6000" initialization="$RepresentationID$/init.mp4" media="$RepresentationID$/seg_$Number$.m4s"/>
      <Representation id="v240" bandwidth="400000" width="426" height="240" codecs="avc1.42c01e"/>
      <Representation id="v360" bandwidth="800000" width="640" height="360" codecs="avc1.4d401e"/>
      <Representation id="v720" bandwidth="2800000" width="1280" height="720" codecs="avc1.64001f"/>
      <Representation id="v1080" bandwidth="5000000" width="1920" height="1080" codecs="avc1.640028"/>
    </AdaptationSet>
    <AdaptationSet contentType="audio" mimeType="audio/mp4" lang="en">
      <ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cbcs" cenc:default_KID="7c745cac-571c-f7d7-4128-e25c83c9a84e"/>
      <ContentProtection schemeIdUri="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"/>
      <ContentProtection schemeIdUri="urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95"/>
      <SegmentTemplate timescale="48000" initialization="$RepresentationID$/init.mp4" media="$RepresentationID$/t$Time$.m4s">
        <SegmentTimeline>
          <S t="0" d="288000" r="7"/>
        </SegmentTimeline>
      </SegmentTemplate>
      <Representation id="a1" bandwidth="128000" codecs="mp4a.40.2" audioSamplingRate="48000"/>
    </AdaptationSet>
  </Period>
</MPD>
`

const mpdURL = "https://cdn.example.com/lighthouse/dash/manifest.mpd"

// @step xml
type node struct {
	name, raw string
	parent    int
}

// parseXML lists every element in document order, with the text of its attributes and the index of its parent.
func parseXML(text string) ([]node, error) {
	var nodes []node
	var stack []int
	i := 0
	for {
		lt := strings.Index(text[i:], "<")
		if lt < 0 {
			break
		}
		lt += i
		if strings.HasPrefix(text[lt:], "<!--") {
			end := strings.Index(text[lt:], "-->")
			if end < 0 {
				break
			}
			i = lt + end + 3
			continue
		}
		if lt+1 < len(text) && text[lt+1] == '?' {
			end := strings.Index(text[lt:], "?>")
			if end < 0 {
				break
			}
			i = lt + end + 2
			continue
		}
		gt := strings.Index(text[lt:], ">")
		if gt < 0 {
			return nil, errors.New("unfinished tag")
		}
		gt += lt
		i = gt + 1
		if text[lt+1] == '/' {
			if len(stack) > 0 {
				stack = stack[:len(stack)-1]
			}
			continue
		}
		selfClosing := text[gt-1] == '/'
		inner := text[lt+1 : gt]
		if selfClosing {
			inner = text[lt+1 : gt-1]
		}
		name, raw := inner, ""
		if sp := strings.IndexAny(inner, " \t\r\n"); sp >= 0 {
			name, raw = inner[:sp], inner[sp:]
		}
		parent := -1
		if len(stack) > 0 {
			parent = stack[len(stack)-1]
		}
		nodes = append(nodes, node{name, raw, parent}) // @note A node remembers its parent, so "the children of this AdaptationSet" is a filter. Text, entities and namespaces are not handled: this is a small reader, not an XML parser.
		if !selfClosing {
			stack = append(stack, len(nodes)-1)
		}
	}
	return nodes, nil
}

// xattr returns the value of name="..." inside a tag's attribute text. The name must follow a space, so d does not match id.
func xattr(raw, name string) string {
	at := strings.Index(raw, " "+name+`="`)
	if at < 0 {
		return ""
	}
	start := at + len(name) + 3
	end := strings.Index(raw[start:], `"`)
	if end < 0 {
		return ""
	}
	return raw[start : start+end]
}

// @end

// @step fill
// isoSeconds reads "PT1H2M3.5S" as 3723.5. Only hours, minutes and seconds are read.
func isoSeconds(s string) float64 {
	if !strings.HasPrefix(s, "PT") {
		return 0
	}
	total, num := 0.0, ""
	for _, c := range s[2:] {
		if (c >= '0' && c <= '9') || c == '.' {
			num += string(c)
		} else {
			v, _ := strconv.ParseFloat(num, 64)
			unit := 1.0
			if c == 'H' {
				unit = 3600
			} else if c == 'M' {
				unit = 60
			}
			total += v * unit
			num = ""
		}
	}
	return total
}

func fillTemplate(t, id string, number int, time int64) string {
	t = strings.ReplaceAll(t, "$RepresentationID$", id)
	t = strings.ReplaceAll(t, "$Number$", strconv.Itoa(number)) // @note The three names a player swaps for real values. A real parser also handles widths such as $Number%05d$.
	return strings.ReplaceAll(t, "$Time$", strconv.FormatInt(time, 10))
}

// timelineTimes: each entry is t (where it starts, -1 means right after the one before), d (its length) and r (how many times it repeats after the first).
func timelineTimes(entries [][3]int64) []int64 {
	var times []int64
	var next int64
	for _, e := range entries {
		at := e[0]
		if at < 0 {
			at = next
		}
		for k := int64(0); k <= e[2]; k++ { // @note r="7" means eight segments, not seven: the first plus seven repeats.
			times = append(times, at)
			at += e[1]
		}
		next = at
	}
	return times
}

// @end

// @step mpd
func resolve(base, ref string) string {
	b, _ := url.Parse(base)
	r, _ := url.Parse(ref)
	return b.ResolveReference(r).String() // @note The standard library already joins relative links, so this listing does not repeat the by-hand version.
}

type protection struct{ scheme, value, kid string }
type rep struct {
	id, size, init string
	bandwidth      int
	urls           []string
}
type adaptationSet struct {
	typ, mime string
	prot      []protection
	reps      []rep
}

func parseMpd(text, base string) (string, float64, []adaptationSet, error) {
	nodes, err := parseXML(text)
	if err != nil {
		return "", 0, nil, err
	}
	kids := func(parent int, name string) []int {
		var out []int
		for i, n := range nodes {
			if n.parent == parent && n.name == name {
				out = append(out, i)
			}
		}
		return out
	}
	root := -1
	for i, n := range nodes {
		if n.name == "MPD" {
			root = i
			break
		}
	}
	if root < 0 {
		return "", 0, nil, errors.New("not a manifest: no MPD element")
	}
	periods := kids(root, "Period")
	if len(periods) == 0 {
		return "", 0, nil, errors.New("not a manifest: no Period element")
	}
	duration := isoSeconds(xattr(nodes[root].raw, "mediaPresentationDuration"))
	var sets []adaptationSet
	for _, a := range kids(periods[0], "AdaptationSet") {
		set := adaptationSet{typ: xattr(nodes[a].raw, "contentType"), mime: xattr(nodes[a].raw, "mimeType")}
		for _, c := range kids(a, "ContentProtection") {
			set.prot = append(set.prot, protection{xattr(nodes[c].raw, "schemeIdUri"), xattr(nodes[c].raw, "value"), strings.ReplaceAll(xattr(nodes[c].raw, "cenc:default_KID"), "-", "")})
		}
		for _, r := range kids(a, "Representation") {
			tpls := kids(r, "SegmentTemplate")
			if len(tpls) == 0 {
				tpls = kids(a, "SegmentTemplate") // @note A template may sit on the Representation or be shared by the whole AdaptationSet. The nearest one wins.
			}
			raw := nodes[r].raw
			out := rep{id: xattr(raw, "id"), size: "-"}
			out.bandwidth, _ = strconv.Atoi(xattr(raw, "bandwidth"))
			if w := xattr(raw, "width"); w != "" {
				out.size = w + "x" + xattr(raw, "height")
			}
			if len(tpls) > 0 {
				t := nodes[tpls[0]].raw
				timescale, err := strconv.ParseFloat(xattr(t, "timescale"), 64)
				if err != nil {
					timescale = 1
				}
				startNumber, err := strconv.Atoi(xattr(t, "startNumber"))
				if err != nil {
					startNumber = 1
				}
				var times []int64
				if timelines := kids(tpls[0], "SegmentTimeline"); len(timelines) > 0 {
					var entries [][3]int64
					for _, s := range kids(timelines[0], "S") {
						e := [3]int64{-1, 0, 0}
						if v := xattr(nodes[s].raw, "t"); v != "" {
							e[0], _ = strconv.ParseInt(v, 10, 64)
						}
						e[1], _ = strconv.ParseInt(xattr(nodes[s].raw, "d"), 10, 64)
						e[2], _ = strconv.ParseInt(xattr(nodes[s].raw, "r"), 10, 64)
						entries = append(entries, e)
					}
					times = timelineTimes(entries)
				} else {
					d, _ := strconv.ParseInt(xattr(t, "duration"), 10, 64)
					count := int64(math.Ceil(duration * timescale / float64(d))) // @note With no timeline, every segment lasts exactly duration, so the count is the film length divided by it, rounded up.
					for k := int64(0); k < count; k++ {
						times = append(times, k*d)
					}
				}
				out.init = resolve(base, fillTemplate(xattr(t, "initialization"), out.id, 0, 0))
				for k, tm := range times {
					out.urls = append(out.urls, resolve(base, fillTemplate(xattr(t, "media"), out.id, startNumber+k, tm)))
				}
			}
			set.reps = append(set.reps, out)
		}
		sets = append(sets, set)
	}
	return xattr(nodes[root].raw, "type"), duration, sets, nil
}

// @end

func main() {
	kind, duration, sets, _ := parseMpd(MPD, mpdURL)
	fmt.Printf("mpd %s %.3fs\n", kind, duration)
	for _, s := range sets {
		fmt.Printf("set %s %s\n", s.typ, s.mime)
		for _, p := range s.prot {
			if p.scheme == "urn:mpeg:dash:mp4protection:2011" {
				fmt.Printf("  protection scheme %s kid %s\n", p.value, p.kid)
			} else {
				fmt.Printf("  protection system %s\n", p.scheme[9:])
			}
		}
		for _, r := range s.reps {
			fmt.Printf("  rep %s %d %s segments %d\n", r.id, r.bandwidth, r.size, len(r.urls))
			fmt.Printf("    init %s\n", r.init)
			fmt.Printf("    first %s\n", r.urls[0])
			fmt.Printf("    last %s\n", r.urls[len(r.urls)-1])
		}
	}
	for _, c := range [][2]string{{"empty", ""}, {"not xml", "hello"}} {
		if _, _, _, err := parseMpd(c[1], mpdURL); err != nil {
			fmt.Printf("%s: error %s\n", c[0], err)
		} else {
			fmt.Printf("%s: ok\n", c[0])
		}
	}
}
