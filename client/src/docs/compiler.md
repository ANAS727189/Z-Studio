# How the compiler works

The Z-- compiler turns text into WebAssembly in a few steps, each done by a part you can read on its own.

![The program goes through the lexer, the parser and the check of scopes and types. The checked tree becomes C, LLVM IR or WebAssembly](/compiler-architecture.svg)

It is written by hand in plain JavaScript, without any libraries. The pages after this one take the steps one by one, with this program as the example:

```zmm
start
  let n = 3
  while n > 0 {
    print(n * n)
    n--
  }
end
```

```output
9
4
1
```

## The steps

| Step | Turns | Into | File in `Compiler/src` |
|---|---|---|---|
| Lexer | Text | Tokens: words, numbers and symbols | `lexer.js` |
| Parser | Tokens | A syntax tree: which part belongs to which | `parser.js` |
| Analyzer | The tree | The same tree, plus what every name and value is | `analyzer.js` |
| Generator | The checked tree | C, LLVM IR or WebAssembly | `visitor.js`, `llvm.js`, `wasm.js` |

The first three steps are called the front end. They deal with your language. The last step is the back end, which deals with the language of the machine. Because they are separate, Z-- can have three back ends that share everything before them. `frontend.js` is the piece that ties them together.

## Follow one line

Here is what happens to `n--`:

1. The **lexer** reads `n`, `-` and `-`, and makes two tokens: a name, and the symbol `--`.
2. The **parser** sees a name followed by `--` and makes a node "take one off, after use", with the variable `n` in it.
3. The **analyzer** finds that `n` is a global variable and a number, so `--` is allowed.
4. The **generator** for WebAssembly writes: get `n`, get 1, subtract, set `n`.

## Mistakes

Each step finds its own kind of mistake:

| Step | Finds | Example |
|---|---|---|
| Lexer | Characters and strings that make no sense | `Unexpected character @` |
| Parser | Parts that are missing or in the wrong place | `Expected ) before the end of the line` |
| Analyzer | Unknown names and wrong types | `Undefined variable: totl` |
| The running program | What depends on the values | `index 3 is out of bounds` |

If a step finds something, the next steps don't run. That is why you see new errors after you fix a missing bracket.

A step doesn't stop at its first mistake. It skips ahead to a place where it can go on, and it reports at most one problem of the parser for each line, since the others are usually caused by the first.

## Why three outputs

- **WebAssembly** runs in the browser, so running a program needs no server.
- **LLVM IR** runs on the server and in the tests. It was there first, and it decides how a program should behave.
- **C** is the easiest one to read, and any C compiler can turn it into a normal program.

The three have to agree. The tests run many programs, some of them made up at random, on more than one back end and compare the output.

## Use the compiler from JavaScript

`compile` gives the result of every step. It never throws for a mistake in the program:

```js title="Compiler/try.js"
import { compile } from './src/compile.js';

const { tokens, ast, ir, c, diagnostics } = compile('start\n  print(6 * 7)\nend');

console.log(tokens.length);
console.log(diagnostics);
```

`diagnostics` is a list of mistakes, each with a line, a column and a message. It is empty here. The editor calls the same function a moment after you stop typing.

## Next steps

1. [Lexer and parser](/docs/lexer-and-parser): from text to a tree
2. [Types and scopes](/docs/types-and-scopes): checking what it means
3. [Code generation](/docs/code-generation): from the tree to code
4. [Running in the browser](/docs/running-in-the-browser): from code to output
