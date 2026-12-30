# Syntax

These are the rules that hold everywhere in a Z-- program: how it starts, where lines end, and how names work.

```zmm
start
  // Everything goes between start and end.
  let year = 2026
  print("Hello, " + year)
end
```

```output
Hello, 2026
```

## Start and end

A program begins with `start` and ends with `end`. Only comments and blank lines may come before `start` or after `end`.

```zmm error
start
  print("inside")
end
print("outside")
```

```output
Error at line 4, column 1: Unexpected code after end. Move it before end
```

## Lines and statements

A statement is one instruction, such as `let x = 5` or `print(x)`. Put one on each line. You don't need a semicolon, but you can use one to put several statements on a line:

```zmm
start
  let a = 1; let b = 2; print(a + b)
end
```

```output
3
```

A line can't be continued on the next one. A long expression, a call and an array all have to fit on one line:

```zmm error
start
  let sum = 1 +
    2
  print(sum)
end
```

```output
Error at line 2, column 16: Expected a value before the end of the line
```

## Blocks

A block is a group of statements in `{ }`. `if`, `else`, `while`, `for` and `fun` each have one. The `{` has to be on the same line as the word it belongs to:

```zmm error
start
  if 1 < 2
  {
    print("yes")
  }
end
```

```output
Error at line 2, column 11: Expected { before the end of the line
Error at line 3, column 3: Unexpected {
```

The closing `}` can go anywhere after the last statement. `else` can follow it on the same line or start a new one. Indentation is up to you. These docs use two spaces.

## Comments

The compiler ignores comments. `//` starts one that lasts until the end of the line. `/*` and `*/` surround one that can cover several lines.

```zmm
start
  // Speed of light in km/s
  let c = 299792 // rounded

  /* This part
     is skipped. */
  print(c)
end
```

```output
299792
```

A `/* */` comment can't contain another one. It ends at the first `*/`.

## Names

Names of variables and functions are made of the letters `a` to `z`, digits and `_`. They can't start with a digit, and letters with accents are not allowed.

| Name | Allowed |
|---|---|
| `total`, `player2`, `_temp`, `maxSpeed` | Yes |
| `2nd` | No, it starts with a digit |
| `max-speed` | No, `-` means minus |
| `café` | No, `é` is not a plain letter |
| `end` | No, it is a keyword |

Upper and lower case matter in names, so `count` and `Count` are two different variables.

## Keywords

These words have a meaning of their own and can't be used as names:

`start`, `end`, `let`, `print`, `input`, `if`, `else`, `while`, `for`, `break`, `continue`, `fun`, `arg`, `return`, `true`, `false`

Keywords work in any case. `PRINT` is the same as `print`, so `Print` and `End` are not free as names either.

```zmm
start
  Let count = 3
  PRINT(count)
END
```

```output
3
```

> [!TIP]
> Write keywords in lower case. Everyone who reads your program expects it.

## Next steps

Read [Variables](/docs/variables), or see all of the syntax at once in the [Cheat sheet](/docs/cheat-sheet).
