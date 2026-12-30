# Introduction

Z Studio is an online editor for Z--, a small programming language with a compiler written from scratch.

Here is a complete Z-- program. Press **Run in the editor** to try it.

```zmm
start
  let name = "Z--"
  print("Hello from " + name)

  for i = 1, i <= 3, i++ {
    print(i + " squared is " + i * i)
  }
end
```

```output
Hello from Z--
1 squared is 1
2 squared is 4
3 squared is 9
```

## What is in Z Studio

- **A language.** Z-- has variables, numbers, strings, arrays, conditions, loops and functions. You can read all of it in an hour. Start with [Syntax](/docs/syntax) or the [Cheat sheet](/docs/cheat-sheet).
- **An editor.** It runs in the browser, underlines mistakes as you type, and shows output while your program runs. See [The editor](/docs/editor).
- **A compiler you can look inside.** The Compiler panel shows every step from your text to the code that runs. See [Compiler panel](/docs/compiler-panel).
- **Seven other languages.** C, C++, Java, Python, JavaScript, Go and Rust run on a server. See [Other languages](/docs/other-languages).

## Where your program runs

A compiler is a program that translates code from one language to another. The Z-- compiler turns your program into WebAssembly, a format that browsers can run at close to the speed of a native program.

All of this happens on your own computer, inside the browser tab. Your Z-- code is not sent to a server. The other languages do go through one, because a browser can't run them by itself.

## What it is for

Z Studio is a student project, made for fun and for learning. It was inspired by the blog posts Austin Henley wrote about building a small compiler.

> [!NOTE]
> Z-- is for learning, not for production. It has no files, no network, no modules and no standard library. [Limits](/docs/limits) lists what it can't do.

## How to read these docs

| You want to | Go to |
|---|---|
| Write something now | [Your first program](/docs/first-program) |
| Look up a detail of the language | [Syntax](/docs/syntax) and the pages after it |
| Understand an error message | [Errors](/docs/errors) |
| Learn how a compiler is built | [How the compiler works](/docs/compiler) |
| Run Z Studio on your computer | [Run it locally](/docs/run-locally) |

The programs in these docs are complete. You can open each one in the [editor](/z-studio/code-editor) and run it there.

## Next steps

Write [your first program](/docs/first-program). It takes about five minutes.
