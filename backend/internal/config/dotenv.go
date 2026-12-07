package config

import (
	"bufio"
	"os"
	"strings"
)

// LoadDotEnv reads KEY=VALUE lines from each file in order and sets the ones that are not
// already in the environment, so a real environment variable always wins and the first file
// listed wins over later ones. Missing files are skipped. It is a dev convenience: production
// should set real environment variables.
func LoadDotEnv(paths ...string) (loaded []string, err error) {
	for _, p := range paths {
		f, openErr := os.Open(p)
		if os.IsNotExist(openErr) {
			continue
		}
		if openErr != nil {
			return loaded, openErr
		}
		sc := bufio.NewScanner(f)
		for sc.Scan() {
			key, val, ok := parseEnvLine(sc.Text())
			if !ok {
				continue
			}
			if _, set := os.LookupEnv(key); !set {
				os.Setenv(key, val)
			}
		}
		f.Close()
		if err := sc.Err(); err != nil {
			return loaded, err
		}
		loaded = append(loaded, p)
	}
	return loaded, nil
}

func parseEnvLine(line string) (key, val string, ok bool) {
	line = strings.TrimSpace(line)
	if line == "" || strings.HasPrefix(line, "#") {
		return "", "", false
	}
	line = strings.TrimPrefix(line, "export ")
	key, val, found := strings.Cut(line, "=")
	key = strings.TrimSpace(key)
	if !found || key == "" {
		return "", "", false
	}
	val = strings.TrimSpace(val)
	if len(val) >= 2 && (val[0] == '"' || val[0] == '\'') && val[len(val)-1] == val[0] {
		return key, val[1 : len(val)-1], true
	}
	if i := strings.Index(val, " #"); i >= 0 { // trailing comment on an unquoted value
		val = strings.TrimSpace(val[:i])
	}
	return key, val, true
}
