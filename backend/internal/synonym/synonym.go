package synonym

import (
	_ "embed"
	"encoding/json"
	"strings"
)

//go:embed synonyms.json
var synonymsJSON []byte

var groups [][]string

func init() {
	if err := json.Unmarshal(synonymsJSON, &groups); err != nil {
		panic("synonym: invalid synonyms.json: " + err.Error())
	}
}

func Expand(q string) []string {
	trimmed := strings.TrimSpace(q)
	if trimmed != "" {
		for _, group := range groups {
			for _, term := range group {
				if strings.EqualFold(trimmed, term) {
					out := make([]string, 0, len(group))
					out = append(out, trimmed)
					for _, other := range group {
						if !strings.EqualFold(other, trimmed) {
							out = append(out, other)
						}
					}
					return out
				}
			}
		}
	}
	return []string{q}
}
