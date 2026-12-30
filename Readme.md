# Z Studio

[![Release Version](https://img.shields.io/badge/v-1.0.0-blue.svg)](https://github.com/ANAS727189/Z-Studio/releases)

**Z Studio** is a full-stack development ecosystem for the **Z--** programming language with an online editor and a compiler written from scratch. It is a student project for learning how languages and compilers work, not for production.

---

## Screenshots

![The Z Studio editor with a Z-- program and the WebAssembly the compiler made from it](docs/screenshots/landing.webp)

<!-- <p align="center">
  <a href="https://www.youtube.com/watch?v=fw6ugNq17QU">
    <img src="https://img.youtube.com/vi/fw6ugNq17QU/maxresdefault.jpg" width="80%">
  </a>
</p> -->

![The Z Studio editor with a Z-- program and the WebAssembly the compiler made from it](client/public/z-studio-editor.webp)

---

## Key Features

**Custom Language: Z--**
* Minimal and expressive syntax with `start`/`end` blocks, `let` declarations, and functions (`fun`).
* Built-in control structures (`if`/`else`, `else if`, `while`, `for`, `break`, `continue`).
* Static typing with type inference for numbers, booleans, strings and arrays.
* Rich literals: decimal, hexadecimal (`0x`), binary (`0b`), octal (`0o`).
* Unary operators: `++`, `--`, `!` and unary minus (`-x`), plus compound assignment (`+=`, `-=`, `*=`, `/=`, `%=`).
* Arrays with index-based read/write, string concatenation.


**From-Scratch Compiler**
1. Lexer ➔ 2. Parser ➔ 3. AST ➔ 4. Type Analysis ➔ 5. C, LLVM IR and WebAssembly Generators


* Implements key compiler stages by hand for learning and extensibility.
* Generates human-readable C code for portability and LLVM IR for optimizations.
* Generates WebAssembly, which is what runs when you press Run.
* Underlines type errors, undefined names and wrong argument counts in the editor as you type.


**Modern Web-Based Editor**
* Real-time syntax highlighting for Z-- and popular languages (C, C++, Java, Python, JavaScript, Go, Rust).
* Runs Z-- in your browser, in a web worker. Your code is not sent to a server.
* Shows output while the program runs, with a Stop button. Programs are stopped after 60 seconds, and output is cut at 1 MB.
* `input()` in a Z-- program reads from the Standard Input box first. When that runs out, the program waits and you type in the output, like in a terminal. Other languages only read the box.
* A Compiler panel with the tokens, syntax tree, LLVM IR, C and WebAssembly of a Z-- program, each linked to the source line it came from.
* Auto-save in your browser, multiple files, and Ctrl+S to save by hand.
* Share links that hold the code, language and input after the `#`, so nothing is stored on a server.
* Eleven editor themes, and a random cat next to the name. Click it for another one.
* Example programs that open in a new tab. They live in `client/src/examples/`, listed in `examples.json`, with expected outputs in `Compiler/test/examples/`.


**Docs Site** at `/docs`
* 28 pages on the language, the editor and how the compiler works, with search and code that opens in the editor.
* The pages are Markdown files in `client/src/docs/`. A test runs every Z-- program in them.


**Server Backend** (the editor needs it only for languages other than Z--)
* Go-powered API routes:
* `/api/zlang/compile` ➔ compiles and runs Z-- with LLVM, for other clients.
* `/api/judge0/compile` ➔ proxies to Judge0 for multi-language compilation (C, C++, Java, Python, JavaScript, Go and Rust).
* Rate limiting, and limits of 10 seconds, 512 MB of memory and 1 MB of output on every Z-- program it runs.


**Multi-Language Support** via Judge0
* Easily run, test, and share code in C, C++, Java, Python, JavaScript, Go and Rust.



---

## Project Structure

```text
Z-studio/
├── client/      # React + Tailwind web IDE
├── server/      # Go backend API routes
├── Compiler/    # Z-- compiler modules (lexer, parser, AST, codegen)
└── docs/        # Language reference, architecture notes and diagrams

```

---

## Getting Started

### Prerequisites

* **Node.js** (>= 22.12)
* **Go** (>= 1.22), for the server
* **LLVM**, for the `lli` command. The compiler tests and `/api/zlang/compile` use it
* **npm**

### Clone and Install

```bash
git clone https://github.com/ANAS727189/Z-Studio.git
cd Z-Studio

(cd client && npm install)
(cd Compiler && npm install)

```

### Run in Development

Create `client/.env` containing `VITE_API_BASE_URL=http://localhost:3000`, then:

**1. Launch the web IDE**. This is all you need to run Z--

```bash
cd client && npm run dev
```

**2. Launch the server API** in another terminal, to run the other languages

```bash
cd server && go run ./src/main.go
```

The other languages run on [Judge0](https://judge0.com), so the server needs to know which Judge0 to use. Set these in
`server/.env` or in the environment. Z-- needs none of them.

| Variable | Value |
|----------|-------|
| `JUDGE0_BASE_URI` | Address of the Judge0 API, starting with `https://` or `http://`. Always needed |
| `RAPID_API_KEY` | Your RapidAPI key. Only for Judge0 on RapidAPI |
| `RAPID_API_URI` | The RapidAPI host name, without `https://`. Only for Judge0 on RapidAPI |

Without `JUDGE0_BASE_URI`, running one of these languages says that it is not set up on this server.

Open `http://localhost:5173` to start coding in Z--!

### Run the Tests

```bash
(cd Compiler && npx vitest run)
(cd server && go test ./...)
```

---

## Language Reference

For the complete Z-- language specification, see the dedicated reference:

> **📖 [Z-- Language Reference (zmm-lang.md)](docs/zmm-lang.md)**
>
> Covers: program structure, data types, numeric literals, all operators, control flow,
> functions, arrays, strings, and 10 annotated sample programs.

The language reference is maintained separately to keep this README focused on
project setup and usage.

---


## Usage Examples

### Hello World

```text
start
  print("Hello, Z-- World!")
end

```

### Average Calculator

```text
start
  let a = 10
  let b = 20
  let avg = (a + b) / 2
  print("Average is: ")
  print(avg)
end

```

### Fibonacci Generator

```text
start
  let n
  print("How many Fibonacci numbers?")
  input(n)
  let a = 0
  let b = 1
  while n > 0 {
    print(a)
    let c = a + b
    a = b
    b = c
    n = n - 1
  }
end

```

### Recursive Fibonacci

```text
start
  fun fib {
    arg = (n)
    if n <= 1 { return n }
    return fib(n - 1) + fib(n - 2)
  }
  print(fib(6))
end

```

### Unary Operators

```text
start
  let x = 3
  ++x
  x--
  let y = -x
  print(y)
end

```

### Arrays

```text
start
  let nums = [2, 4, 6, 8]
  print(nums[0] + nums[1] + nums[2] + nums[3])

  let values = [1, 1, 1]
  values[1] = 5
  values[2] = values[1] + 4
  print(values[0] + values[1] + values[2])
end

```

---

## Contributing

Contributions and feature requests are warmly welcome!

1. **Fork** the repository and create a new branch.
2. **Commit** your changes with meaningful messages.
3. **Push** to your fork.
4. Open a **Pull Request**.

---

## ✍️ Author

Built with love & passion by **Anas** 💻

---

© 2025 Z Studio Contributors. All rights reserved.
