package services

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const (
	// Covers both the compile step and the program run.
	runTimeout = 10 * time.Second
	// Per stream, so a printing loop cannot exhaust memory.
	maxOutputBytes = 1 << 20
	// Address space for a running program. Includes LLVM itself.
	maxMemoryKB = 512 * 1024
	// Extra requests wait for a free slot.
	maxConcurrentRuns = 3
)

// cappedBuffer keeps the first maxOutputBytes and drops the rest.
type cappedBuffer struct{ buf bytes.Buffer }

func (c *cappedBuffer) Write(p []byte) (int, error) {
	if room := maxOutputBytes - c.buf.Len(); room > 0 {
		c.buf.Write(p[:min(room, len(p))])
	}
	return len(p), nil
}

func (c *cappedBuffer) String() string { return c.buf.String() }

// Result is what a program printed and how long it ran for.
type Result struct {
	Output   string
	Duration time.Duration
}

// CompilerError is a problem to show the user: a compile error, a runtime
// error or a server problem. Output is whatever was printed before it.
type CompilerError struct {
	Message string
	Output  string
}

type ZLangService struct {
	CompilerPath string
	slots        chan struct{}
}

func NewZLangService(compilerPath string) *ZLangService {
	return &ZLangService{
		CompilerPath: strings.TrimSpace(compilerPath),
		slots:        make(chan struct{}, maxConcurrentRuns),
	}
}

func findLLI() (string, error) {
	candidates := []string{"lli", "lli-14", "lli.exe", "lli-14.exe"}

	for _, name := range candidates {
		if path, err := exec.LookPath(name); err == nil {
			return path, nil
		}
	}

	return "", errors.New("LLVM interpreter not found in PATH")
}

// Run compiles a Z-- program and executes it with the given standard input.
func (s *ZLangService) Run(ctx context.Context, code, stdin string) (Result, *CompilerError) {
	select {
	case s.slots <- struct{}{}:
		defer func() { <-s.slots }()
	case <-ctx.Done():
		return Result{}, &CompilerError{Message: "The server is busy. Please try again."}
	}

	ctx, cancel := context.WithTimeout(ctx, runTimeout)
	defer cancel()

	if info, err := os.Stat(s.CompilerPath); err != nil || info.IsDir() {
		return Result{}, internalError("compiler script not found at %q", s.CompilerPath)
	}
	lli, err := findLLI()
	if err != nil {
		return Result{}, internalError("%v", err)
	}

	dir, err := os.MkdirTemp("", "zlang-*")
	if err != nil {
		return Result{}, internalError("create temp dir: %v", err)
	}
	defer os.RemoveAll(dir)

	input := filepath.Join(dir, "input.z--")
	if err := os.WriteFile(input, []byte(code), 0o600); err != nil {
		return Result{}, internalError("write source: %v", err)
	}

	output := filepath.Join(dir, "output")
	compile := runCommand(compilerCommand(ctx, "node", s.CompilerPath, input, output), dir, "")
	if compile.err != nil {
		if message := strings.TrimSpace(compile.stderr); message != "" && ctx.Err() == nil {
			return Result{}, &CompilerError{Message: message}
		}
		return Result{}, internalOrTimeout(ctx, compile.err)
	}

	program := runCommand(programCommand(ctx, lli, output+".ll"), dir, stdin)
	if program.err != nil {
		problem := explainFailure(ctx, program)
		problem.Output = program.stdout
		return Result{}, problem
	}
	return Result{Output: program.stdout, Duration: program.duration}, nil
}

// compilerCommand runs our own compiler. It gets PATH but none of the server's secrets.
func compilerCommand(ctx context.Context, name string, args ...string) *exec.Cmd {
	cmd := exec.CommandContext(ctx, name, args...)
	cmd.Env = []string{"PATH=" + os.Getenv("PATH")}
	return cmd
}

// programCommand runs untrusted code: with an empty environment and, where
// there is a shell to set them, limits on memory and core dumps.
func programCommand(ctx context.Context, name string, args ...string) *exec.Cmd {
	cmd := exec.CommandContext(ctx, name, args...)
	if sh, err := exec.LookPath("sh"); err == nil {
		limits := fmt.Sprintf(`ulimit -c 0; ulimit -v %d 2>/dev/null; exec "$@"`, maxMemoryKB)
		cmd = exec.CommandContext(ctx, sh, append([]string{"-c", limits, "sh", name}, args...)...)
	}
	cmd.Env = []string{}
	return cmd
}

type commandResult struct {
	stdout, stderr string
	duration       time.Duration
	err            error
}

func runCommand(cmd *exec.Cmd, dir, stdin string) commandResult {
	var stdout, stderr cappedBuffer
	cmd.Dir = dir
	cmd.Stdin = strings.NewReader(stdin)
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	cmd.WaitDelay = time.Second

	start := time.Now()
	err := cmd.Run()
	return commandResult{stdout.String(), stderr.String(), time.Since(start), err}
}

func explainFailure(ctx context.Context, program commandResult) *CompilerError {
	stderr := strings.TrimSpace(program.stderr)
	switch {
	case ctx.Err() != nil:
		return internalOrTimeout(ctx, program.err)
	case strings.HasPrefix(stderr, "Runtime error"):
		return &CompilerError{Message: stderr}
	case strings.Contains(stderr, "Stack dump") || stderr == "":
		// Array access is checked, so running out of stack is the one way left to crash.
		log.Printf("program crashed: %v", program.err)
		return &CompilerError{Message: "Runtime error: too many function calls inside each other. The recursion never stops, or goes too deep."}
	default:
		return internalError("lli failed: %v: %s", program.err, stderr)
	}
}

func internalOrTimeout(ctx context.Context, err error) *CompilerError {
	if errors.Is(ctx.Err(), context.DeadlineExceeded) {
		return &CompilerError{Message: fmt.Sprintf("Stopped after %s. Is there a loop that never ends?", runTimeout)}
	}
	return internalError("%v", err)
}

// internalError logs the details and gives the user a message without them.
func internalError(format string, args ...any) *CompilerError {
	log.Printf("zlang: "+format, args...)
	return &CompilerError{Message: "Something went wrong on the server. Please try again."}
}
