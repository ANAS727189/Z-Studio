package schema

// MaxSourceBytes limits source code and stdin.
const MaxSourceBytes = 64 * 1024

type ZLangPayload struct {
	Code  string
	Stdin string
}

func ValidateZLangPayload(body map[string]any) (ZLangPayload, string) {
	code, ok := body["code"].(string)
	if !ok || code == "" {
		return ZLangPayload{}, "Code is required"
	}

	stdin := ""
	if raw, exists := body["stdin"]; exists {
		if stdin, ok = raw.(string); !ok {
			return ZLangPayload{}, "stdin must be a string"
		}
	}

	if len(code) > MaxSourceBytes || len(stdin) > MaxSourceBytes {
		return ZLangPayload{}, "Code and input must each be under 64 KB"
	}
	return ZLangPayload{Code: code, Stdin: stdin}, ""
}
