# Other languages

Besides Z--, the editor runs C, C++, Java, Python, JavaScript, Go and Rust on a server.

## Run a program

1. Choose the language in the bar above the code.
2. Write your program. A new file holds a small one that works.
3. Type its input in the **Standard Input** box, if it needs any.
4. Press **Run Code**.

The first run can take a minute, because the server goes to sleep when nobody uses it. If you see "Can't reach the server", wait a moment and try again.

## What is different from Z--

| | Z-- | Other languages |
|---|---|---|
| Where it runs | In your browser | On a server |
| Your code is sent | No | Yes, to our server and from there to Judge0 |
| Works offline | Yes, once the page is loaded | No |
| Output | While the program runs | All at once, at the end |
| Input | From the box, or typed while it runs | Only from the box |
| Stop button | Yes | No |
| Mistakes underlined | Yes | No |
| Compiler panel | Yes | No |
| Memory use shown | No | Yes |

[Judge0](https://judge0.com) is a service that compiles and runs programs in a closed-off environment.

> [!WARNING]
> Don't put passwords or keys in a program you run on a server.

## Files

| Language | Ending of a file |
|---|---|
| C | `.c` |
| C++ | `.cpp` |
| Java | `.java` |
| Python | `.py` |
| JavaScript | `.js` |
| Go | `.go` |
| Rust | `.rs` |
| Z-- | `.zmm` |

In Java, keep the class name `Main` from the first example.

## Reading input

Each language reads the Standard Input box in its own way. In JavaScript, which runs outside a browser here, you can read all of it at once:

```js
const lines = require('fs').readFileSync(0, 'utf8').split('\n');
console.log(Number(lines[0]) * 2);
```

A program that asks for more than the box holds gets the end of the input. What happens then depends on the language.

## Limits

- 10 runs a minute for each person.
- The code and the input can each be up to 64 KB.
- Judge0 has limits of its own for time and memory. There can also be a daily limit. The message then says that it has been reached, and Z-- still works.

## On your own copy

If you run Z Studio yourself, you have to connect it to a Judge0 service first. See [Run it locally](/docs/run-locally#set-up-the-other-languages).
