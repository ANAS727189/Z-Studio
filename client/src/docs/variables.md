# Variables

A variable is a name for a value that your program can use and change.

```zmm
start
  let score = 10
  score = score + 5
  print(score)
end
```

```output
15
```

## Declare a variable

Write `let`, a name, `=` and a value:

```zmm
let lives = 3
let player = "Mira"
let speed = 1.5
let hasKey = true
let scores = [90, 72, 88]
```

After that, use the name without `let` to change the value:

```zmm
let lives = 3
lives = 2
lives -= 1
```

You can leave out the value. A number then starts at `0`, and a string starts empty:

```zmm
start
  let count
  print(count)
end
```

```output
0
```

## Types

Every variable has a type, and there are only three:

| Type | Examples | More |
|---|---|---|
| Number | `42`, `-1.5`, `0xFF`, `true` | [Numbers](/docs/numbers) |
| String | `"hello"`, `""` | [Strings](/docs/strings) |
| Array of numbers or of strings | `[1, 2, 3]`, `["a", "b"]` | [Arrays](/docs/arrays) |

`true` and `false` are the numbers `1` and `0`, so there is no separate boolean type.

You never write the type. The compiler takes it from the first value the variable gets, and the variable keeps it:

```zmm error
start
  let age = 20
  age = "twenty"
end
```

```output
Error at line 3, column 3: age is a number, so it can't be set to a string
```

This also works when the first value comes later. Here `city` is a string from the start, because of line 3:

```zmm
start
  let city
  city = "Dharwad"
  print(city)
end
```

```output
Dharwad
```

> [!NOTE]
> A variable that never gets a value from your code is a number. That matters for `input`: to read text, write `let name = ""` first. See [Input and output](/docs/input-and-output#read-text).

## Scope

The scope of a variable is the part of the program where its name works. Z-- has two kinds:

- **Global** variables are the ones outside all functions. They work everywhere, also inside functions.
- **Local** variables are the parameters, `let` variables and `for` counters of a function. They work only in that function.

```zmm
start
  let total = 0

  fun add {
    arg = (price)
    let withTax = price * 1.1
    total = total + withTax
  }

  add(100)
  add(50)
  print(total)
end
```

```output
165
```

`total` is global, so the function can change it. `withTax` is local. Each call gets its own.

### Blocks don't have a scope

A `{ }` block of an `if` or a loop does not make a new scope. A variable declared in one still exists after it, and `let` with a name that is taken sets the variable that is already there:

```zmm
start
  let x = 1
  if true {
    let x = 2
  }
  print(x)
end
```

```output
2
```

### Shadowing

A local variable with the same name as a global one hides it inside the function. This is called shadowing. The global keeps its value.

```zmm
start
  let x = 1

  fun show {
    let x = 5
    print(x)
  }

  show()
  print(x)
end
```

```output
5
1
```

Without the `let`, the function would change the global `x`.

> [!WARNING]
> A name is local in the whole function, also above its `let`. If a function prints `x` and declares its own `x` further down, it prints `0` and not the global value.

## Declare without let

An assignment to a new name also creates the variable:

```zmm
start
  points = 7
  print(points)
end
```

```output
7
```

Outside functions this makes a global. Inside a function it makes a local, unless a global with that name exists.

> [!TIP]
> Use `let` anyway. If you mistype a name in an assignment, such as `pionts = 8`, you get a second variable and no error.

## Next steps

See what you can put in a variable: [Numbers](/docs/numbers), [Strings](/docs/strings) and [Arrays](/docs/arrays).
