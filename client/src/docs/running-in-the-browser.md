# Running in the browser

When you press Run, your browser compiles the program, starts it apart from the page, and shows its output as it comes.

```text
Page                               Worker
  code and input  ------------>    compile to WebAssembly
                                   run it
  show output     <------------    text, several times a second
  show the end    <------------    error, if any, and time
```

## In a worker

A browser tab normally does one thing at a time. If a program ran on the page itself, a long loop would freeze the buttons, the editor, and also **Stop**.

So it runs in a web worker, a second line of work that the browser runs beside the page. The page and the worker can't see each other's variables. They only send messages. The worker is `client/src/workers/zmm.worker.ts`, and the page's side is `client/src/utils/runInBrowser.ts`.

**Stop** ends the whole worker, because nothing can interrupt a loop from outside. The page then starts a new worker for the next program. The limit of 60 seconds works the same way.

## The host functions

WebAssembly can only calculate. It can't show anything or read anything. It gets those abilities as functions from JavaScript, called host functions:

| Function | Used for |
|---|---|
| `print_number`, `print_string` | `print` |
| `read_number`, `read_string` | `input` |
| `concat`, `number_to_string`, `compare` | Working with strings |
| `fmod` | `%`, when a side is not a whole number |
| `fail_index`, `fail_stack` | Stopping with a runtime error |
| `look` | Showing output early |

They are in `Compiler/src/wasm-runtime.js`. That file uses nothing from the page, so you can also run a program with Node.js:

```js title="Compiler/try.js"
import { compileToWasm } from './src/wasm.js';
import { runWasm } from './src/wasm-runtime.js';

const { wasm } = compileToWasm('start\n  print(6 * 7)\nend');
const { error } = runWasm(wasm, { write: text => process.stdout.write(text) });
```

This prints `42`, and `error` is `null`.

## Numbers and strings

Numbers are printed as C would print them with up to 10 digits, so that the output is the same as that of the LLVM version. JavaScript writes numbers differently, so `wasm-number.js` does this by hand.

Strings belong to JavaScript, and the program only holds references to them. When nothing uses a string any more, the browser frees it.

## Show output early

Sending every line to the page on its own would be slow. So printed text is collected and sent when 16 KB is waiting or 50 milliseconds have passed.

But who looks at the clock while the program calculates? The program does. Each turn of a loop and each call checks one number. While output is waiting, it counts down, and after 100 steps it calls `look`, which checks the time. When nothing is waiting, this costs almost nothing.

## Input while a program runs

A WebAssembly program can't wait for you to type. Once started, it runs until the end. There are newer ways around that, but they don't work in all browsers.

Z-- uses a trick. The language has no random numbers and no clock, so the same input always gives the same output. When the input runs out:

1. The program is stopped, and the page shows a field.
2. You type a line. It is added to the input.
3. The program runs again **from the start**, with all input so far.
4. Output that was already shown is left out, so you only see what is new.

```zmm input="12\n30"
start
  let a
  let b
  print("First number?")
  input(a)
  print("Second number?")
  input(b)
  print("Sum: " + (a + b))
end
```

```output
First number?
Second number?
Sum: 42
```

If you type both numbers, this program runs three times. You don't notice, because each run takes less than a millisecond or so. A program that calculates for five seconds before it asks will take five seconds again after every line.

> [!NOTE]
> This works only as long as Z-- programs can't use chance or time. Adding random numbers to the language would break it.

The code is `createSession` in `wasm-runtime.js`.

## Runtime errors

When an index is out of range, the program calls `fail_index` with the index and the number of a place. The compiler stored a list of such places in the module, each with its line and name. JavaScript looks it up, makes the message and stops the program.

Two errors come from the browser instead. If too many calls are inside each other, the browser's stack is full. If strings take too much space, there is no memory left. The messages of browsers differ, so `wasm-runtime.js` turns them into one of ours.

## Differences from LLVM

The tests compare both, but a few things can't be the same:

| | In the browser | With `lli` |
|---|---|---|
| Calls inside each other | About 5,000 to 8,000 in Chrome | Hundreds of thousands |
| Long strings | 64 MB each, 512 MB of copying in total | Until the memory is full |
| An index that is not a number | Shown as `nan` | Shown as `nan` or `-nan` |

## Next steps

The [server](/docs/server) runs what the browser can't.
