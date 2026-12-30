# Input and output

Show values with `print`, and read what someone types with `input`.

```zmm input="6 4"
start
  let width
  let height
  input(width)
  input(height)
  print("Area: " + width * height)
end
```

```output
Area: 24
```

## Print

`print` takes one value and always ends the line. The value can be any expression that gives a number or a string.

```zmm
start
  print("text")
  print(3 * 4)
  print("Both: " + 3 * 4)
  print("")
  print("done")
end
```

```output
text
12
Both: 12

done
```

To put several values on one line, join them with `+`. `print(a, b)` is an error. To build a line piece by piece, use a string variable, as in [Strings](/docs/strings#build-a-string).

The brackets are optional. `print 5` works too.

## Read a number

`input(n)` reads a number into the variable `n`. It reads into variables only, not into array elements:

```zmm input="12"
start
  let marks = [0, 0]
  let n
  input(n)
  marks[0] = n
  print(marks[0])
end
```

```output
12
```

Spaces and line ends separate numbers, so `3 4` on one line is the same as `3` and `4` on two. You can type `42`, `-1.5`, `.5`, `2e3` or `0xFF`.

`input` takes as much as can be a number and leaves the rest. From `12abc` it reads `12`, and `abc` is still waiting for the next `input`. If there is no number at all, the program stops:

```zmm error input="twelve"
start
  let n
  input(n)
end
```

```output
Runtime error at line 3: input(n) expected a number
```

## Read text

If the variable holds a string, `input` reads the rest of the line as text. So give it an empty string first:

```zmm input="Grace Hopper"
start
  let name = ""
  input(name)
  print("Hello " + name)
end
```

```output
Hello Grace Hopper
```

> [!WARNING]
> `let name` without a value makes a number, and then `input(name)` expects one. Write `let name = ""`.

Spaces and blank lines before the text are skipped, so you can't read an empty line. Spaces after the text are kept. One `input` reads at most 1,023 bytes, which is 1,023 characters of plain English text.

You can read numbers and text in any order:

```zmm input="19\nIIIT Dharwad"
start
  let age
  let college = ""
  input(age)
  input(college)
  print(age + ", " + college)
end
```

```output
19, IIIT Dharwad
```

## Where input comes from

A Z-- program first reads what is in the **Standard Input** box. When that is used up and the program asks for more, it waits. A field appears at the end of the output:

1. Type a value and press Enter. The program goes on.
2. If there is nothing more, press **End input** or Ctrl+D. The program then stops with an error, because it asked for something that will not come.

```zmm error
start
  let n
  input(n)
  print(n)
end
```

```output
Runtime error at line 3: input(n) has no input left to read
```

You can also paste several lines at once. Waiting does not count towards the 60 seconds a program may run.

> [!NOTE]
> After every line you type, the program runs again from the start with all input so far, and only the new output is shown. You notice this only if it works for a long time before it asks. [Running in the browser](/docs/running-in-the-browser#input-while-a-program-runs) explains why.

## Read until the end

A program can't check whether there is more input. Agree on a value that means "stop":

```zmm input="5 8 2 0"
start
  let total = 0
  let n
  input(n)

  while n != 0 {
    total += n
    input(n)
  }

  print("Total: " + total)
end
```

```output
Total: 15
```

Or read first how many values will follow:

```zmm input="3\n10 20 60"
start
  let count
  let sum = 0
  input(count)

  for i = 0, i < count, i++ {
    let n
    input(n)
    sum += n
  }

  print("Average: " + sum / count)
end
```

```output
Average: 30
```

## Limits

A program can print 1 MB. The editor cuts off the rest and says so, and the program keeps running. See [Limits](/docs/limits).
