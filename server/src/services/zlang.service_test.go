package services

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func newTestService(t *testing.T) *ZLangService {
	t.Helper()
	if _, err := exec.LookPath("node"); err != nil {
		t.Skip("node is not installed")
	}
	if _, err := findLLI(); err != nil {
		t.Skip("lli is not installed")
	}
	path, err := filepath.Abs(filepath.Join("..", "..", "..", "Compiler", "src", "index.js"))
	if err != nil {
		t.Fatal(err)
	}
	return NewZLangService(path)
}

func program(body string) string { return "start\n" + body + "\nend\n" }

func TestRunPassesStdinToTheProgram(t *testing.T) {
	result, runErr := newTestService(t).Run(context.Background(), program("let a\nlet b\ninput(a)\ninput(b)\nprint(a + b)"), "3 4")
	if runErr != nil {
		t.Fatalf("unexpected error: %+v", runErr)
	}
	if result.Output != "7\n" {
		t.Errorf("got %q, want %q", result.Output, "7\n")
	}
	if result.Duration <= 0 {
		t.Error("expected a run time")
	}
}

func TestProgramsDoNotInheritServerSecrets(t *testing.T) {
	t.Setenv("RAPID_API_KEY", "secret-value")
	for _, command := range []func() *exec.Cmd{
		func() *exec.Cmd { return programCommand(context.Background(), "/usr/bin/env") },
		func() *exec.Cmd { return compilerCommand(context.Background(), "/usr/bin/env") },
	} {
		out, err := command().Output()
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(string(out), "secret-value") {
			t.Errorf("child process can see the API key:\n%s", out)
		}
	}
}

func TestRuntimeErrorsKeepEarlierOutput(t *testing.T) {
	_, runErr := newTestService(t).Run(context.Background(), program("let a = [1]\nprint(\"before\")\nprint(a[5])"), "")
	if runErr == nil {
		t.Fatal("expected an error")
	}
	if runErr.Output != "before\n" {
		t.Errorf("got output %q", runErr.Output)
	}
	if !strings.Contains(runErr.Message, "line 4") || !strings.Contains(runErr.Message, "out of bounds") {
		t.Errorf("got message %q", runErr.Message)
	}
}

func TestInfiniteRecursionIsExplained(t *testing.T) {
	_, runErr := newTestService(t).Run(context.Background(), program("fun f {\narg = (n)\nreturn f(n + 1) + 1\n}\nprint(f(0))"), "")
	if runErr == nil {
		t.Fatal("expected an error")
	}
	if !strings.Contains(runErr.Message, "recursion") || strings.Contains(runErr.Message, "Stack dump") {
		t.Errorf("got message %q", runErr.Message)
	}
}

func TestMemoryIsLimited(t *testing.T) {
	start := time.Now()
	_, runErr := newTestService(t).Run(context.Background(), program("let s = \"xxxxxxxxxxxxxxxx\"\nwhile 1 == 1 {\ns = s + s\n}"), "")
	if runErr == nil || !strings.Contains(runErr.Message, "out of memory") {
		t.Fatalf("got %+v", runErr)
	}
	if time.Since(start) > 8*time.Second {
		t.Error("memory limit did not stop the program early")
	}
}

func TestCompileErrorsDoNotRevealServerPaths(t *testing.T) {
	_, runErr := newTestService(t).Run(context.Background(), program("print(x)"), "")
	if runErr == nil || !strings.Contains(runErr.Message, "Undefined variable: x") {
		t.Fatalf("got %+v", runErr)
	}
	if strings.Contains(runErr.Message, os.TempDir()) {
		t.Errorf("message reveals a path: %q", runErr.Message)
	}
}

func TestOnlyAFewProgramsRunAtOnce(t *testing.T) {
	service := newTestService(t)
	for i := 0; i < maxConcurrentRuns; i++ {
		service.slots <- struct{}{}
	}
	ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancel()
	if _, runErr := service.Run(ctx, program("print(1)"), ""); runErr == nil || !strings.Contains(runErr.Message, "busy") {
		t.Fatalf("expected to be told the server is busy, got %+v", runErr)
	}
}

func TestLimiterForgetsExpiredClients(t *testing.T) {
	limiter := NewFixedWindowLimiter(20*time.Millisecond, 5)
	var wg sync.WaitGroup
	for i := 0; i < 500; i++ {
		wg.Add(1)
		go func() { defer wg.Done(); limiter.Allow(strings.Repeat("x", i)) }()
	}
	wg.Wait()
	time.Sleep(30 * time.Millisecond)
	limiter.Allow("new")
	if n := len(limiter.entries); n != 1 {
		t.Errorf("limiter still remembers %d clients", n)
	}
}
