package app

import (
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"zstudio/server/src/config"
)

func send(t *testing.T, cfg config.Config, method, path string) (int, string) {
	t.Helper()
	body := strings.NewReader(`{"language_id": 109, "source_code": "print(1)"}`)
	w := httptest.NewRecorder()
	New(cfg, log.New(io.Discard, "", 0)).ServeHTTP(w, httptest.NewRequest(method, path, body))
	return w.Code, w.Body.String()
}

func TestJudge0NotConfigured(t *testing.T) {
	for path, method := range map[string]string{"/api/judge0/compile": "POST", "/api/judge0/system-info": "GET"} {
		status, body := send(t, config.Config{}, method, path)
		if status != http.StatusNotImplemented || !strings.Contains(body, "not set up on this server") {
			t.Errorf("%s: got %d %s", path, status, body)
		}
	}
}

func TestJudge0Configured(t *testing.T) {
	judge0 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, `{"stdout": "1\n", "status": {"id": 3}}`)
	}))
	status, body := send(t, config.Config{Judge0BaseURI: judge0.URL}, "POST", "/api/judge0/compile")
	if status != http.StatusOK || !strings.Contains(body, `"stdout":"1\n"`) {
		t.Errorf("got %d %s", status, body)
	}

	judge0.Close()
	status, body = send(t, config.Config{Judge0BaseURI: judge0.URL}, "POST", "/api/judge0/compile")
	if status != http.StatusInternalServerError || !strings.Contains(body, "not available right now") {
		t.Errorf("unreachable: got %d %s", status, body)
	}
}
