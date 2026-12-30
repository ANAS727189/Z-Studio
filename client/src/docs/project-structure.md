# Project structure

This page shows where everything is in the repository, and where to start if you want to change something.

```text
Z-Studio/
  client/       the website: landing page, docs and editor
  Compiler/     the Z-- compiler and its tests
  server/       the Go server for other languages
  docs/         longer notes about the language and the design
  docker-compose.yml
```

The code is at [github.com/ANAS727189/Z-Studio](https://github.com/ANAS727189/Z-Studio).

## The compiler folder

| File in `Compiler/src` | What it does |
|---|---|
| `compile.js` | Runs all steps and returns every result. The editor uses it |
| `index.js` | The command line |
| `lexer.js`, `token.js` | [Text to tokens](/docs/lexer-and-parser#tokens) |
| `parser.js`, `ast.js` | [Tokens to a tree](/docs/lexer-and-parser#the-syntax-tree) |
| `analyzer.js` | [Types and scopes](/docs/types-and-scopes) |
| `suggest.js` | "Did you mean ...?" |
| `range.js` | Which part of a line to underline |
| `frontend.js` | The steps that all outputs share |
| `visitor.js` | [Writes C](/docs/code-generation#c) |
| `llvm.js` | [Writes LLVM IR](/docs/code-generation#llvm-ir) |
| `wasm.js`, `wasm-binary.js` | [Write WebAssembly](/docs/code-generation#webassembly) |
| `wasm-wat.js` | Shows that WebAssembly as text |
| `wasm-runtime.js`, `wasm-number.js`, `wasm-text.js` | [Run it](/docs/running-in-the-browser), with input, numbers and strings |

The compiler has no dependencies. Only `index.js` uses Node.js, so the rest works in the browser too.

`Compiler/test` has the tests, and `Compiler/test-code` has Z-- programs that they use.

## The client folder

| Path in `client/src` | What is in it |
|---|---|
| `pages` | One file for each page of the site |
| `components/Layout` | The parts of the editor: tabs, input, output, Compiler panel |
| `components/landing` | The parts of the landing page |
| `components/docs` | The docs site: sidebar, search, Markdown. The pages are in `docs` |
| `components/code`, `components/ui` | Small parts that several pages share |
| `docs` | These docs, one Markdown file for each page |
| `examples` | The programs behind **Examples**, with their list in `examples.json` |
| `hooks` | Running, compiling while you type, underlining mistakes |
| `utils` | Running programs, share links, saving files |
| `workers` | The [worker](/docs/running-in-the-browser#in-a-worker) that runs Z-- |
| `lib` | The list of languages, and colors for Z-- |
| `themes` | Color themes of the editor |

The client is built with React, TypeScript, Vite and Tailwind CSS. The code area is Monaco. It imports the compiler straight from `Compiler/src`, so there is only one copy.

## The server folder

See [Server](/docs/server#where-the-code-is).

## Change something

| To | Start here |
|---|---|
| Add an example program | Add a `.zmm` file and a line in `examples.json`, and its output in `Compiler/test/examples` |
| Correct these docs | `client/src/docs` |
| Improve an error message | Search for its text in `lexer.js`, `parser.js` or `analyzer.js` |
| Add an operator | Follow `^`, which is called `BITXOR` in the code, through `token.js`, `lexer.js`, `parser.js` and the three generators |
| Add a keyword | The same path, plus `analyzer.js`, and `client/src/lib/zmmLanguage.ts` for its color |
| Add a server setting | `server/src/config/config.go` |

> [!TIP]
> Run the tests before and after a change. They run every program in these docs and compare the output, so they also tell you when a page is no longer true. See [Run the tests](/docs/run-locally#run-the-tests).

## Contribute

1. Fork the repository and make a branch.
2. Add a test that fails without your change.
3. Make the change, and run the tests.
4. Open a pull request.
