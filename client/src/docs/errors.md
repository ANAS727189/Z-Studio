# Errors

This page lists every error message of Z--, with what causes it and how to fix it.

```zmm error
start
  let count = 5
  print(cuont)
end
```

```output
Error at line 3, column 9: Undefined variable: cuont. Did you mean count?
```

## Two kinds of errors

- A **compile error** starts with `Error at line`. The compiler found a mistake before the program ran, so nothing runs until you fix it. The editor also underlines these while you type.
- A **runtime error** starts with `Runtime error`. The program was running when it happened, and what it printed before stays on the screen.

In the output you can click the line number to go to that place in your code.

> [!TIP]
> Fix the first error first. The ones below it often disappear with it. A mistake in the spelling of the code hides all the other kinds, so new ones can show up after you fix it.

The **Code** column in the tables below has a short program that gives the message. A `;` stands for a new line.

## Start and end

| Message | Code | Fix |
|---|---|---|
| `Program must begin with start` | `print(1)` | Put `start` on the first line. Only comments may come before it |
| `Program must end with end` | `start; print(1)` | Put `end` on the last line. A block without `}` can also cause this |
| `Unexpected code after end. Move it before end` | `start; end; print(1)` | Move the code up, or delete it |

## Characters, text and numbers

| Message | Code | Fix |
|---|---|---|
| `Unexpected character @` | `let a = 1 @ 2` | Remove the character. Z-- has no meaning for it |
| `Unexpected character '. Strings use double quotes` | `print('hi')` | Write `"hi"` |
| `Unexpected character “. Strings use straight quotes, like "this"` | `print(“hi”)` | Replace the curly quotes, which often come from copied text |
| `Unexpected character #. Comments start with //` | `# note` | Write `// note` |
| `This string is never closed. Add " at the end` | `print("abc)` | Close the string on the same line |
| `This comment is never closed. Add */ at the end` | `/* note` | Add `*/` |
| `Expected a digit after the decimal point` | `let a = 5.` | Write `5` or `5.0` |
| `Expected a hex digit after 0x` | `let a = 0xZ` | Use `0` to `9` and `a` to `f` |
| `Expected 0 or 1 after 0b` | `let a = 0b2` | Use only `0` and `1` |
| `Expected a digit from 0 to 7 after 0o` | `let a = 0o9` | Use `0` to `7` |

Two more are rare. `Strings can't contain tabs. Use spaces` means there is a tab character between the quotes. `This number is too large` means a number has more than about 308 digits.

## Something is missing

These say what the compiler expected and what it found in that place.

| Message | Code | Fix |
|---|---|---|
| `Expected ) before the end of the line` | `print(5` | Close the bracket on the same line |
| `Expected ] before the end of the line` | `let a = [1, 2` | Close the array on the same line |
| `Expected ) before ,` | `print(1, 2)` | `print` takes one value. Join several with `+` |
| `Expected a value before the end of the line` | `let x =` | Add the value. An expression can't go on to the next line |
| `Expected a value before )` | `print()` | Put a value in the brackets. For an empty line, write `print("")` |
| `Expected { before the end of the line` | `if 1 > 0` | Move the `{` up to the line of the `if` |
| `Expected { before =` | `let x = 1; if x = 1 { }` | Compare with `==` |
| `Expected } to close the if on line 2` | `if 1 {; print(1)` | Add the missing `}` |
| `Unexpected }` | `print(1); }` | Remove the `}`, or find the block that was closed too early |
| `Unexpected )` | `print(1))` | Remove the extra bracket |
| `else needs an if before it` | `else { }` | Put `else` right after the `}` of an `if` |
| `Expected , before ;` | `for i = 0; i < 3; i++ { }` | Use commas between the parts of a `for` |
| `Expected a loop variable, like i = 0` | `for (i = 0, i < 3, i++) { }` | Remove the brackets after `for` |
| `Expected a step, like i++ or i += 2` | `for i = 0, i < 3, ++i { }` | Write `i++` |
| `input requires parentheses, like input(a)` | `let a; input a` | Add the brackets |

## Names

| Message | Code | Fix |
|---|---|---|
| `Undefined variable: speed` | `print(speed)` | Declare it with `let`. In a function, check that it isn't local to another one |
| `Undefined variable: Count. Did you mean count?` | `let count = 1; print(Count)` | Upper and lower case matter |
| `Undefined function: area` | `area(2)` | Define it with `fun area { }` |
| `Undefined function: prnt. Did you mean print?` | `prnt(1)` | Fix the spelling |
| `Expected a variable name before 2` | `let 2nd = 1` | Start the name with a letter or `_` |
| `end is a keyword, so it can't be used as a name` | `let end = 1` | Choose another name. [Syntax](/docs/syntax#keywords) lists the keywords |
| `Function f is already defined` | `fun f { }; fun f { }` | Rename one of them |

## Types

| Message | Code | Fix |
|---|---|---|
| `a is a number, so it can't be set to a string` | `let a = 1; a = "x"` | Use another variable. A variable keeps the type of its first value |
| `* needs numbers, got a string` | `print("5" * 2)` | Use a number. Only `+` works with text |
| `- needs a number, got a string` | `print(-"a")` | Use a number |
| `++ needs a number, got a string` | `let s = "a"; s++` | Use `+=` to add text |
| `== can't compare a string with a number` | `print("5" == 5)` | Make both sides the same type. A variable without a first value is a number |
| `The if condition must be a number or boolean, not a string` | `if "yes" { }` | Compare the string with something. The same exists for `while` and `for` |
| `++ needs a variable or array element` | `5++` | Write `5 + 1` |
| `+= needs a variable or array element on its left` | `5 += 3` | Put a variable on the left |

## Functions

| Message | Code | Fix |
|---|---|---|
| `Expected { before (. Parameters go inside, like arg = (a, b)` | `fun f(a) { }` | Write `fun f {` and put `arg = (a)` on the next line |
| `arg must be the first line of a function` | `fun f {; print(1); arg = (a); }` | Move `arg` to the top of the block |
| `f expects 1 argument, got 2` | `fun f {; arg = (a); }; f(1, 2)` | Pass as many values as there are parameters |
| `f is a function. To call it, write f(...)` | `fun f { }; print(f)` | Add the brackets, even when there is nothing to pass |
| `f takes a number for a elsewhere, so it can't take a string here` | `fun f {; arg = (a); }; f(1); f("x")` | Pass the same type in every call |
| `f returns a number elsewhere, so it can't return a string here` | `fun f {; if 1 { return 1 }; return "x"; }` | Return the same type everywhere |
| `Function f has more than one parameter a` | `fun f {; arg = (a, a); }` | Rename one |
| `Functions can only be defined at the top level` | `if 1 {; fun f { }; }` | Move the function out of the block |
| `return can only be used inside a function` | `return 5` | Remove it. A program ends at `end` |
| `break can only be used inside a loop` | `break` | Remove it, or move it into the loop. The same goes for `continue` |

## Array errors

| Message | Code | Fix |
|---|---|---|
| `a is an array, so it needs an index, like a[0]` | `let a = [1, 2]; print(a)` | Use one element at a time. You can't print or copy a whole array |
| `a is an array, and arrays can't be passed to a function` | `fun f {; arg = (x); }; let a = [1]; f(a)` | Let the function use the global array. See [Arrays and functions](/docs/arrays#arrays-and-functions) |
| `a is not an array` | `let a = 5; print(a[0])` | Only arrays have elements. Strings don't |
| `Array elements must all be the same type` | `let a = [1, "b"]` | Use two arrays |
| `Nested arrays are not supported` | `let a = [[1], [2]]` | Use one long array, and work out the index as `row * width + column` |
| `a has 2 elements, so it can't be set to an array of 3` | `let a = [1, 2]; a = [1, 2, 3]` | Make the array large enough from the start |
| `a holds numbers, so it can't be set to an array of strings` | `let a = [1]; a = ["x"]` | Use another variable |
| `a holds numbers, so an element can't be set to a string` | `let a = [1]; a[0] = "x"` | Store a number |
| `An array index must be a number, not a string` | `let a = [1]; print(a["x"])` | Use a number |
| `An array can only be created by assigning it to a variable` | `print([1, 2])` | Give the array a name first |
| `input can't read into a, which is an array` | `let a = [0]; input(a)` | Read into a variable, then store it in the array |

## Runtime errors

These depend on what the program does, so the compiler can't find them in advance.

### Index out of bounds

The program used an element that does not exist. The last index is one less than the size.

```zmm error
start
  let week = ["Mon", "Tue", "Wed"]
  for i = 1, i <= 3, i++ {
    print(week[i])
  }
end
```

```output
Tue
Wed

Runtime error at line 4: index 3 is out of bounds for week (size 3)
```

Count from `0` and use `<`: `for i = 0, i < 3, i++`.

### Expected a number

`input` found something that is not a number. To read text, give the variable a string first.

```zmm error input="Asha"
start
  let name
  input(name)
end
```

```output
Runtime error at line 3: input(name) expected a number
```

Write `let name = ""`. See [Read text](/docs/input-and-output#read-text).

### No input left

The program asked for more than there was, and you chose **End input**. Put enough values in the Standard Input box, or type them when the program asks.

```zmm error input="1"
start
  let a
  let b
  input(a)
  input(b)
end
```

```output
Runtime error at line 5: input(b) has no input left to read
```

### Too many function calls

A function calls itself without end, or too deep. Check that every path reaches the case that stops.

```zmm error
start
  fun countDown {
    arg = (n)
    return countDown(n - 1)
  }
  countDown(10)
end
```

```output
Runtime error: too many function calls inside each other. The recursion never stops, or goes too deep.
```

### Out of memory

A string became too long, or the program built too many long strings. See [Limits](/docs/limits#while-a-program-runs).

```zmm error
start
  let s = "x"
  while true {
    s += s
  }
end
```

```output
Runtime error: out of memory
```

## Messages from the editor

These are not about your code alone. The last five are for [other languages](/docs/other-languages), which run on a server.

| Note | Meaning |
|---|---|
| `Stopped after 60 seconds. Is there a loop that never ends?` | The program ran too long. Waiting for input does not count |
| `Output was cut at 1 MB.` | The program printed more than the page keeps |
| `The program crashed. It may have used too much memory.` | The browser ended the program |
| `Couldn't load the part that runs Z--. Check your connection, then reload the page.` | The page was not loaded completely |
| `This link could not be opened.` | A [share link](/docs/sharing) is incomplete or damaged |
| `Can't reach the server. It may be waking up, so try again in a minute.` | The server sleeps when nobody uses it, or you are offline |
| `Too many requests, please try again later.` | You ran more than 10 programs in a minute |
| `The daily limit for this language has been reached. Z-- still works.` | The service that runs the other languages allows no more today |
| `The service that runs this language is not available right now.` | That service has a problem |
| `Code and input must each be under 64 KB` | The program or its input is too long for the server |

One more compile error is rare: `The program is too deeply nested`. It takes hundreds of brackets or blocks inside each other.
