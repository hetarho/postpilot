package market

import "strings"

// FillBlanks fills a public body's marked empty places in order: a written text becomes the
// importer's own fixed text, an empty or missing one leaves its place out. It is the rule the
// client's `fillBlanks` applies (MARKET-4).
func FillBlanks(body string, texts []string) string {
	index := 0
	var out []string
	for _, line := range strings.Split(body, "\n") {
		if strings.TrimSpace(line) != BlankText {
			out = append(out, line)
			continue
		}
		var text string
		if index < len(texts) {
			text = strings.TrimSpace(texts[index])
		}
		index++
		if text != "" {
			out = append(out, text)
		}
	}
	return strings.Join(out, "\n")
}
