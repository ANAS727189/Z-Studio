# Cheat sheet

This page shows all of Z-- in short pieces, with links to the details.

## A whole program

```zmm
start
  // Average of three numbers
  let values = [4, 8, 9]
  let sum = 0

  for i = 0, i < 3, i++ {
    sum += values[i]
  }

  print("Average: " + sum / 3)
end
```

```output
Average: 7
```

## Program and comments

```zmm
start
  // one line
  /* several
     lines */
  let a = 1; let b = 2
end
```

More in [Syntax](/docs/syntax).

## Variables and values

```zmm
let count = 3
let price = 2.5
let isOpen = true
let title = "Z--"
let list = [1, 2, 3]
let words = ["a", "b"]
let hex = 0xFF
let binary = 0b1010
let octal = 0o17
let empty
count = 4
list[0] = 9
```

More in [Variables](/docs/variables), [Numbers](/docs/numbers), [Strings](/docs/strings) and [Arrays](/docs/arrays).

## All operators

| Kind | Operators |
|---|---|
| Arithmetic | `+` `-` `*` `/` `%` |
| Assignment | `=` `+=` `-=` `*=` `/=` `%=` |
| One up or down | `x++` `++x` `x--` `--x` |
| Comparison | `==` `!=` `<` `<=` `>` `>=` |
| Logic | `&&` `\|\|` `!` |
| Bitwise | `&` `\|` `^` |

More in [Operators](/docs/operators).

## Text

```zmm
let full = "Ada" + " " + "Lovelace"
let label = "n = " + 5
let sum = "sum = " + (1 + 2)
let isSame = "a" == "a"
let isBefore = "a" < "b"
```

## Decide

```zmm
if x > 10 {
  print("big")
} else if x > 5 {
  print("medium")
} else {
  print("small")
}
```

More in [Conditions](/docs/conditions).

## Repeat

```zmm
for i = 0, i < 5, i++ {
  if i == 2 {
    continue
  }
  print(i)
}

while true {
  x += 1
  if x > 10 {
    break
  }
}
```

More in [Loops](/docs/loops).

## Define functions

```zmm
fun add {
  arg = (a, b)
  return a + b
}

fun hello {
  print("hello")
}

hello()
print(add(2, 3))
```

More in [Functions](/docs/functions).

## Read and print

```zmm
let n
input(n)

let line = ""
input(line)

print(n + ": " + line)
```

More in [Input and output](/docs/input-and-output).

## Different from other languages

| In other languages | In Z-- |
|---|---|
| `fun add(a, b) {` | `fun add {`, with `arg = (a, b)` on the next line |
| `for (i = 0; i < 5; i++)` | `for i = 0, i < 5, i++` |
| `7 / 2` is `3` in C and Java | `7 / 2` is `3.5` |
| `'text'` | `"text"` |
| `"\n"` is a new line | `"\n"` is a backslash and an `n` |
| `elif`, `elseif` | `else if` |
| `list.length`, `len(list)` | Keep the size in a variable |
| `print(a, b)` | `print(a + " " + b)` |
| `true` prints as `true` | `true` prints as `1` |
| `x = null` | There is no empty value |
