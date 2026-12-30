# Z Studio - System Architecture

## Table of Contents
1. [What is Z Studio?](#what-is-z-studio)
2. [High-Level Overview](#high-level-overview)
3. [The Three Pillars](#the-three-pillars)
4. [Understanding the Compiler](#understanding-the-compiler)
5. [What is LLVM?](#what-is-llvm)
6. [Why LLVM?](#why-llvm)
7. [Complete Data Flow](#complete-data-flow)
8. [Directory Structure](#directory-structure)
9. [Key Technologies](#key-technologies)

---

## What is Z Studio?

Z Studio is a full-stack development platform for a custom programming language called **Z--**. It provides:

- A web-based code editor where you can write Z-- programs
- A compiler that translates Z-- code into executable form
- A server that connects the editor to the compiler
- Support for multiple languages via Judge0 integration

Think of it like an online coding playground, similar to Replit or CodePen, but specifically built for the Z-- language that the creator (that's ofcourse me) built from scratch.

---

## High-Level Overview

```
Browser (React + Monaco)
  |
  |-- Z-- program ------> Z-- compiler + WebAssembly, in a web worker
  |                       (nothing is sent to a server)
  |
  |-- other languages --> Go server --> Judge0 API
```

**Simple explanation:** The compiler is plain JavaScript, so the browser compiles and runs Z-- programs itself. The Go server passes the other languages on to Judge0. It can also compile and run Z-- with `lli`, but the web IDE no longer uses that.

---

## The Three Pillars

Z Studio has three main parts (like a three-legged stool):

### 1. Client (Frontend) - `client/`
**What it does:** The web interface where you write code.

- Built with React (a JavaScript framework for building web apps)
- Uses Monaco Editor (the same editor that powers VS Code) for code editing
- Provides syntax highlighting (colors different parts of code)
- Has a terminal/console to show program output
- Lets you switch between Z-- and other languages (Python, C++, Java, etc.)

**Key files:**
- `client/src/App.tsx` - Main application component
- `client/src/pages/` - Different pages (editor, home, etc.)
- `client/src/components/` - Reusable UI pieces

### 2. Server (Backend) - `server/`
**What it does:** The brain that connects everything. It receives code from the browser and decides what to do with it.

- Written in Go (a fast, reliable programming language)
- Provides API endpoints (addresses the frontend can send data to)
- Handles Z-- compilation by calling the Node.js compiler
- Proxies other languages to Judge0 (an online judge/compiler service)
- Has rate limiting (prevents abuse)
- Has security middleware (CORS, error recovery)

**Key paths:**
- `POST /api/zlang/compile` - Compiles Z-- code
- `POST /api/judge0/compile` - Compiles other languages

**Key files:**
- `server/src/main.go` - Entry point, starts the server
- `server/src/app/app.go` - Sets up routes and middleware
- `server/src/controllers/` - Handles HTTP requests
- `server/src/services/` - Business logic (compiling, etc.)
- `server/src/routes/` - URL routing definitions

### 3. Compiler - `Compiler/`
**What it does:** Translates Z-- code into something a computer can run.

This is the heart of the project - a from-scratch compiler built in JavaScript. It takes Z-- code and produces three outputs:
1. **C code** (human-readable C program)
2. **LLVM IR** (low-level intermediate representation)
3. **WebAssembly** (a binary format that browsers run directly)

**Key files:**
- `Compiler/src/lexer.js` - Breaks code into tokens
- `Compiler/src/parser.js` - Understands code structure
- `Compiler/src/ast.js` - Defines the syntax tree nodes
- `Compiler/src/analyzer.js` - Works out scopes and types, and reports mistakes
- `Compiler/src/visitor.js` - Generates C code from AST
- `Compiler/src/llvm.js` - Generates LLVM IR from AST
- `Compiler/src/wasm.js` - Generates WebAssembly from AST, using `wasm-binary.js` for the binary format
- `Compiler/src/wasm-wat.js` - Prints that WebAssembly as text, for the Compiler panel
- `Compiler/src/wasm-runtime.js` - Runs that WebAssembly, with number formatting and input in `wasm-number.js` and strings in `wasm-text.js`
- `Compiler/src/frontend.js` - Everything before code generation, shared by all outputs
- `Compiler/src/index.js` - Main compiler pipeline

---

## Understanding the Compiler

A compiler is a program that translates code from one language to another. Think of it like a translator who converts English sentences into Spanish.

In this case, the compiler translates **Z-- code** into **C code**, **LLVM IR** and **WebAssembly**.

### Why Three Outputs?

1. **C Code (.c file):** 
   - Human-readable
   - Good for understanding what the Z-- code does
   - Can be compiled with any C compiler (gcc, clang)
   
2. **LLVM IR (.ll file):**
   - Lower-level, optimized representation
   - Can be executed directly using `lli` (LLVM interpreter)
   - Faster execution

3. **WebAssembly:**
   - Runs in the browser, so running a program needs no server
   - Must give the same output and the same errors as LLVM IR. The tests compare them.

### The Compiler Pipeline (5 Stages)

```
Z-- Source Code
       |
       v
  +----------+
  |  LEXER   |  Stage 1: Tokenization
  +----------+
       |
       v
  Tokens (list of words/symbols)
       |
       v
  +----------+
  |  PARSER  |  Stage 2: Parsing
  +----------+
       |
       v
  AST (Abstract Syntax Tree)
       |
       v
  +---------------------+
  | CODE GENERATORS     |  Stages 3, 4, 5
  | (C, LLVM and Wasm)  |
  +---------------------+
       |
       +------------------+------------------+
       |                  |                  |
       v                  v                  v
  +-----------+    +-----------+    +-------------+
  | C Output  |    | LLVM IR   |    | WebAssembly |
  | (.c file) |    | (.ll file)|    | (in memory) |
  +-----------+    +-----------+    +-------------+
```

#### Stage 1: Lexer (Lexical Analysis)

**Purpose:** Break raw text into meaningful pieces called "tokens".

**Input:** `let x = 5 + 3`
**Output:** 
- Token: `let` (keyword)
- Token: `x` (identifier)
- Token: `=` (operator)
- Token: `5` (number)
- Token: `+` (operator)
- Token: `3` (number)

**Real-world analogy:** When you read a sentence, your brain automatically breaks it into words. The lexer does this for code.

**File:** `Compiler/src/lexer.js`

Key features:
- Recognizes keywords: `start`, `end`, `let`, `print`, `input`, `if`, `else`, `while`, `for`, `break`, `continue`, `fun`, `arg`, `return`
- Recognizes operators: `+`, `-`, `*`, `/`, `%`, `==`, `!=`, `<`, `>`, `<=`, `>=`, `&&`, `||`, `&`, `|`, `^`, `!`, `++`, `--`, `=`, `+=`, `-=`, `*=`, `/=`, `%=`
- Recognizes literals: numbers (42, 3.14), strings ("hello"), booleans (true, false)
- Recognizes numeric bases: decimal (42), hex (0x2A), binary (0b1010), octal (0o52)
- Handles comments (// and /* */)
- Handles arrays: `[1, 2, 3]`

#### Stage 2: Parser (Syntax Analysis)

**Purpose:** Understand the structure of the code and build a tree representation, called the Abstract Syntax Tree (AST).
##### Parsers are fundamentally based on context-free grammars (CFGs), which are used to define the syntax of programming languages and natural language structures.

<img src="./parser.png" />

**Input:** Tokens from the lexer
**Output:** AST (Abstract Syntax Tree)

**Real-world analogy:** A grammar checker. It ensures sentences follow the rules of the language.

**File:** `Compiler/src/parser.js`

The parser uses **recursive descent parsing** - a method where each grammar rule becomes a function. For example:
- `expression()` handles expressions
- `statement()` handles statements
- `comparison()` handles comparison operations
- `unary()` handles unary operators like `++` and `--`

###### Parsing Techniques

**1. Top-Down Parsing**

This approach constructs the parse tree starting from the **root (start symbol)** and moves toward the **leaves (input tokens)** using **leftmost derivation**.

**a) Recursive Descent Parsing**
- A simple and intuitive parsing method.
- Each non-terminal in the grammar is associated with a separate procedure/function.
- Often uses **backtracking**, meaning it tries alternative productions if one fails.
- Drawbacks:
  - Can be inefficient due to backtracking.
  - Cannot handle **left-recursive grammars** directly.

**b) Predictive Parsing (LL Parsing)**
- A non-recursive top-down parsing technique.
- Uses a **parsing table** and **look-ahead tokens** to choose the correct production rule.
- Does **not** require backtracking, making it more efficient.
- Requirements:
  - Grammar must be free of **left recursion**.
  - Grammar should not have **common prefixes** (usually removed using left factoring).

---

**2. Bottom-Up Parsing**

This approach constructs the parse tree starting from the **leaves (input tokens)** and moves toward the **root (start symbol)**, effectively performing a **reverse rightmost derivation**.

**a) Shift-Reduce Parsing**
- Fundamental bottom-up parsing mechanism.
- Two main operations:
  - **Shift:** Push the next input symbol onto the stack.
  - **Reduce:** Replace a handle on the stack with the corresponding non-terminal using grammar rules.
- Repeats these operations until the start symbol is obtained.

**b) LR Parsing**
- A powerful family of bottom-up parsers.
- Types include:
  - LR(0)
  - SLR(1)
  - LALR(1)
  - CLR(1) / Canonical LR(1)
- Features:
  - Deterministic parsing.
  - No backtracking required.
  - Can handle a larger class of grammars than top-down parsers.
  - Widely used in compiler construction.

**c) Operator Precedence Parsing**
- A specialized bottom-up parsing technique.
- Primarily used for parsing arithmetic expressions.
- Uses:
  - **Operator precedence** (e.g., `*` before `+`)
  - **Associativity** (left-to-right or right-to-left)
- Simplifies expression parsing without requiring a full LR parser.

**Parser duties:**
- Validates syntax
- Builds the AST
- Tracks variable declarations (symbols)
- Tracks function definitions
- Handles operator precedence (multiplication before addition)
- Handles associativity (left-to-right for most operators)
- Error recovery (continues parsing after errors)

#### Stage 3-5: AST and Code Generation

The AST is a tree where each node represents a part of the code.

**Example AST for `let x = 5 + 3`:**

```
LetNode
  |-- name: "x"
  |-- expr: BinOpNode
        |-- left: NumberNode(5)
        |-- op: PLUS
        |-- right: NumberNode(3)
```

**File:** `Compiler/src/ast.js` defines all node types.

**Code Generators** (visitors) walk the AST and generate output:

**C Code Generator** (`Compiler/src/visitor.js`):
- Visits each AST node and emits C code
- Handles variable scoping (global vs function-local)
- Manages type declarations
- Generates proper C syntax with indentation

**LLVM Generator** (`Compiler/src/llvm.js`):
- Visits each AST node and emits LLVM IR instructions
- Uses Static Single Assignment (SSA) form
- Manages temporary variables (%tmp.0, %tmp.1, etc.)
- Handles control flow with labels

**WebAssembly Generator** (`Compiler/src/wasm.js`):
- Visits each AST node and emits the bytes of a WebAssembly module
- Numbers are `f64`. Strings are JavaScript values (`externref`), so the browser frees them
- Number arrays live in linear memory and string arrays in a table. Arrays local to a function are on a stack, so every running call has its own
- Printing, input, joining strings and run time errors are JavaScript functions in `wasm-runtime.js`

**WebAssembly as text** (`Compiler/src/wasm-wat.js`): the WebAssembly tab shows the bytes of the module, decoded into the text format, and not a second translation of the program. The generator keeps names and source ranges beside the module, so they add nothing to what runs. The page makes this text only while the tab is open.

Where WebAssembly differs from LLVM:
- Browsers give a program less stack, so it can recurse about 5,000 to 8,000 calls deep in Chrome. With `lli` it is hundreds of thousands
- Long strings are limited to 64 MB each, and to 512 MB of copying in one run. After that the program stops with "out of memory"
- An index that is not a number is always shown as `nan`. LLVM shows `nan` or `-nan`, depending on how it optimised the program

---

## What is LLVM?

**LLVM** once stood for **Low Level Virtual Machine**. Today it is just a name: LLVM is a collection of compiler tools, not a virtual machine.

### Key Concept: Intermediate Representation (IR)

LLVM uses an intermediate representation that sits between high-level code (like C or Z--) and machine code (binary instructions for your CPU).

```
High-level Code (Z--) → LLVM IR → Machine Code (x86, ARM, etc.)
                        (Platform-independent)
```

### What does LLVM IR look like?

```llvm
; This is LLVM IR code
define double @add(double %a, double %b) {
entry:
  %result = fadd double %a, %b
  ret double %result
}
```

It looks strange, but it's designed to be:
- Language-independent
- Easy to optimize
- Easy to convert to machine code

### LLVM Tools

- **`llvm-as`**: Assembles .ll text into .bc bitcode
- **`llc`**: Compiles LLVM IR to native machine code
- **`lli`**: Runs LLVM IR directly, by compiling it in memory or interpreting it (what Z Studio uses!)

### Why LLVM IR for Z--?

1. **No C compiler needed:** The web server can run Z-- code without needing gcc
2. **Fast execution:** `lli` executes IR much faster than interpreting the AST
3. **Optimization opportunities:** LLVM can optimize the code
4. **Portability:** Same IR works on Windows, Mac, Linux

---

## Why LLVM?

You might wonder: "Why not just run the C code? Why add LLVM?"

### The Problem with C

To run C code, you need:
1. A C compiler (gcc, clang, msvc)
2. The compiler must be installed on the server
3. Cross-platform compilation is complex
4. Compilation adds latency (wait for compile, then run)

### The LLVM Solution

1. **No C compiler needed:** `lli` is a single executable
2. **Fast:** No separate compile and link steps. `lli` compiles the IR in memory and runs it
3. **Cross-platform:** Same .ll file runs anywhere with lli
4. **Modern:** LLVM is used by production compilers (Clang, Rust, Swift)

### The Hybrid Approach

Z Studio generates C, LLVM IR and WebAssembly:
- C code = documentation / debugging / alternative compilation path
- LLVM IR = execution on the server, and the reference for how programs behave
- WebAssembly = execution in the browser

---

## Complete Data Flow

### When You Run Z-- Code in the Web IDE

1. You press **Run**. The page hands your code and the Standard Input text to a web worker.
2. The worker calls `compileToWasm()`: lexer, parser, analyzer, then the WebAssembly generator. Mistakes come back as messages with line numbers.
3. `runWasm()` runs the module. Output is sent to the page while the program is still running.
4. **Stop**, or 60 seconds, ends the worker, and with it the program.

#### Input While a Program Runs

WebAssembly can't wait for someone to type. The ways around that don't fit here: `SharedArrayBuffer` needs headers that would block the images and scripts we load from other sites, and not every browser can suspend WebAssembly (JSPI). Z-- has no random numbers and no clock, so the same input always gives the same output. `createSession()` in `wasm-runtime.js` uses that:

1. When the input runs out, `runWasm()` stops the program and returns `needsInput`.
2. The page shows a field at the end of the output. The time limit is off while it waits.
3. The line is added to the input, and the same compiled module runs again from the start. Output that was already shown is left out.
4. **End input** (Ctrl+D) shows the error the program would give without more input.

The cost is that everything before the question runs again for every line. The time shown is that of the last run, which is the whole program without the waiting.

A new feature that makes programs depend on time or chance would break this.

### When You Run Another Language

The page sends the code to `POST /api/judge0/compile`. The Go server adds the API key, passes it to Judge0 and returns the result.

### The Server's Own Z-- Endpoint

`POST /api/zlang/compile` takes `{ "code": "...", "stdin": "..." }`. The server runs the compiler with Node.js in a temporary directory, runs the `.ll` file with `lli` under time, memory and output limits, and returns `{ "success": true, "programOutput": "5\n", "time": 0.02 }`.

---

## Directory Structure

```
Z-Studio/
├── client/                          # Frontend - React Web IDE
│   ├── src/
│   │   ├── App.tsx                 # Main app component
│   │   ├── pages/                  # Page components
│   │   ├── components/             # Reusable UI
│   │   ├── lib/                    # Libraries and configs
│   │   ├── utils/                  # Helper functions
│   │   ├── themes/                 # Styling
│   │   └── index.css               # Global styles
│   ├── public/                     # Static assets
│   ├── index.html                  # HTML entry point
│   ├── vite.config.ts              # Build configuration
│   └── package.json                # Dependencies
│
├── server/                          # Backend - Go API
│   ├── src/
│   │   ├── main.go                 # Server entry point
│   │   ├── app/
│   │   │   └── app.go              # App setup, wiring
│   │   ├── config/
│   │   │   └── config.go           # Configuration loading
│   │   ├── controllers/
│   │   │   ├── zlang.controllers.go   # Z-- compilation handler
│   │   │   └── judge0.controllers.go  # Judge0 proxy handler
│   │   ├── services/
│   │   │   ├── zlang.service.go       # Compiler execution logic
│   │   │   ├── judge0.service.go      # Judge0 API calls
│   │   │   └── rate_limiter.go        # Rate limiting
│   │   ├── routes/
│   │   │   ├── zlang.routes.go        # Z-- API routes
│   │   │   ├── judge0.routes.go       # Judge0 API routes
│   │   │   └── base.routes.go         # Health check routes
│   │   ├── middlewares/
│   │   │   └── middlewares.go         # CORS, logging, recovery
│   │   ├── httpx/
│   │   │   └── httpx.go               # HTTP helpers
│   │   └── schema/
│   │       ├── zlang.schema.go        # Request validation
│   │       └── judge0.schema.go       # Judge0 request format
│   └── Dockerfile
│
├── Compiler/                        # Z-- Compiler (Node.js)
│   ├── src/
│   │   ├── index.js                # Main compiler entry
│   │   ├── lexer.js                # Tokenizer (text → tokens)
│   │   ├── token.js                # Token types and Token class
│   │   ├── parser.js               # Parser (tokens → AST)
│   │   ├── ast.js                  # AST node definitions
│   │   ├── analyzer.js             # Scopes and types
│   │   ├── visitor.js              # C code generator
│   │   ├── llvm.js                 # LLVM IR generator
│   │   ├── wasm.js                 # WebAssembly generator
│   │   ├── wasm-wat.js             # Shows WebAssembly as text
│   │   └── wasm-runtime.js         # Runs WebAssembly programs
│   ├── test/                       # Test files
│   │   └── integration.test.js     # Integration tests
│   ├── test-code/                  # 27 Z-- test programs
│   ├── compile-samples/            # Generated .c and .ll files
│   └── package.json                # Dependencies
│
├── docs/                            # Documentation
│   ├── architecture.md             # (This file)
│   ├── flow.md                     # What happens to a program, step by step
│   ├── zmm-lang.md                 # Language reference
│   └── *.png                       # Diagrams
│
├── docker-compose.yml              # Docker orchestration
├── Readme.md                       # Project README
└── SECURITY.md                     # Security policy
```

---

## Key Technologies

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Frontend | React + TypeScript | Web user interface |
| Frontend Build | Vite | Fast development server |
| Styling | Tailwind CSS | Utility-first CSS |
| Code Editor | Monaco Editor | VS Code's editor component |
| Backend | Go (Golang) | API server |
| Compiler | JavaScript (Node.js) | Z-- compilation |
| LLVM | LLVM IR + lli | Code execution |
| Containerization | Docker | Deployment |
| Testing | Vitest | Unit/integration tests |

---

## Summary

Z Studio has three parts:

1. **Client:** the React editor, which also compiles and runs Z-- in the browser
2. **Server:** a Go API that runs the other languages through Judge0
3. **Compiler:** plain JavaScript, built from scratch, that turns Z-- into C, LLVM IR and WebAssembly

The compiler has no dependencies and uses no browser or Node.js APIs except in its command line, so the same code runs in both.
