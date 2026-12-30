package schema

import (
	"strings"
	"testing"
)

func TestZLangPayload(t *testing.T) {
	payload, problem := ValidateZLangPayload(map[string]any{"code": "start\nend", "stdin": "3 4"})
	if problem != "" || payload.Code != "start\nend" || payload.Stdin != "3 4" {
		t.Errorf("got %+v, %q", payload, problem)
	}
	if _, problem := ValidateZLangPayload(map[string]any{"code": "start\nend"}); problem != "" {
		t.Errorf("stdin should be optional, got %q", problem)
	}
	for name, body := range map[string]map[string]any{
		"missing code":  {},
		"numeric stdin": {"code": "x", "stdin": 5},
		"huge code":     {"code": strings.Repeat("x", MaxSourceBytes+1)},
		"huge stdin":    {"code": "x", "stdin": strings.Repeat("x", MaxSourceBytes+1)},
	} {
		if _, problem := ValidateZLangPayload(body); problem == "" {
			t.Errorf("%s was accepted", name)
		}
	}
}

func TestJudge0PayloadIsSizeLimited(t *testing.T) {
	if _, problem := ValidateJudge0Payload(map[string]any{"language_id": 1, "source_code": strings.Repeat("x", MaxSourceBytes+1)}); problem == "" {
		t.Error("huge source was accepted")
	}
}
