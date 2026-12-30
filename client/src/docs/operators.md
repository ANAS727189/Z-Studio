# Operators

This page lists every operator, what it does and which one goes first.

```zmm
start
  let a = 7
  let b = 2
  print(a + b * 10)
  print((a + b) * 10)
  print(a > b && b > 0)
end
```

```output
27
90
1
```

## Arithmetic

| Operator | Meaning | Example | Result |
|---|---|---|---|
| `+` | Add, or join strings | `7 + 2` | `9` |
| `-` | Subtract | `7 - 2` | `5` |
| `*` | Multiply | `7 * 2` | `14` |
| `/` | Divide, without rounding | `7 / 2` | `3.5` |
| `%` | Remainder | `7 % 2` | `1` |
| `-x` | Negative | `-7` | `-7` |

There is no operator for powers. Multiply, or write a function like `power` in [Functions](/docs/functions#return-a-value). [Numbers](/docs/numbers#remainder) explains `%` with negative and decimal numbers.

## Assignment

| Operator | Same as |
|---|---|
| `x = 5` | |
| `x += 5` | `x = x + 5` |
| `x -= 5` | `x = x - 5` |
| `x *= 5` | `x = x * 5` |
| `x /= 5` | `x = x / 5` |
| `x %= 5` | `x = x % 5` |

They work on variables and on array elements, such as `values[1] *= 2`. `+=` also adds to a string. An assignment is a statement and has no value, so `a = b = 5` and `if x = 5` are errors.

## Add or subtract one

`++` adds 1 and `--` subtracts 1. As a statement of its own, `x++` and `++x` do the same. Inside an expression the position matters:

```zmm
start
  let x = 5
  print(x++)
  print(x)
  print(++x)
end
```

```output
5
6
7
```

`x++` gives the old value and then adds. `++x` adds first and gives the new value.

## Comparison

`==`, `!=`, `<`, `<=`, `>` and `>=` give `1` when they are true and `0` when they are not. Both sides have to be numbers, or both strings.

> [!WARNING]
> `1 < x < 10` does not check a range. It compares `1 < x`, which is `0` or `1`, with `10`, so it is always true. Write `1 < x && x < 10`.

## Logic

| Operator | True when |
|---|---|
| `a && b` | Both are true |
| `a \|\| b` | At least one is true |
| `!a` | `a` is false |

Every number except `0` counts as true. The result is always `1` or `0`, so `5 && 3` is `1`.

`&&` and `||` skip the right side when the left side already decides. This makes it safe to check something first and use it after:

```zmm
start
  let values = [3, 8, 5]
  let i = 3

  if i < 3 && values[i] > 4 {
    print("found")
  } else {
    print("nothing there")
  }
end
```

```output
nothing there
```

`values[3]` does not exist, but it is never read.

## Bitwise

These work on the binary digits (bits) of whole numbers:

| Operator | A bit in the result is 1 when | Example | Result |
|---|---|---|---|
| `&` | It is 1 on both sides | `6 & 3` | `2` |
| `\|` | It is 1 on at least one side | `6 \| 3` | `7` |
| `^` | It is 1 on exactly one side | `6 ^ 3` | `5` |

Both sides are first turned into 64-bit whole numbers. Decimals are cut off, so `5.9 & 7` is `5`, and `nan` becomes `0`. To cut off the decimals of any number, use `x | 0`.

There are no shift operators. Multiply by 2 to shift left. To shift right, divide by 2 and cut off the decimals: `(x / 2) | 0`.

## Which operator goes first

Operators higher in this table go first. Those on the same line go from left to right.

| Order | Operators |
|---|---|
| First | `x++` `x--` |
| | `++x` `--x` `-x` `+x` `!x` |
| | `*` `/` `%` |
| | `+` `-` |
| | `==` `!=` `<` `<=` `>` `>=` |
| | `&` |
| | `^` |
| | `\|` |
| | `&&` |
| Last | `\|\|` |

> [!WARNING]
> `&`, `^` and `|` go after comparisons, as in C. `x & 1 == 0` means `x & (1 == 0)`, which is always `0`. Write `(x & 1) == 0`.

Use brackets when you are not sure. They cost nothing.

## Types

| Operators | Numbers | Strings |
|---|---|---|
| `+` `+=` | Yes | Yes, also a string with a number |
| `==` `!=` `<` `<=` `>` `>=` | Yes | Yes, two strings |
| All others | Yes | No |

## Next steps

Use comparisons and logic in [Conditions](/docs/conditions) and [Loops](/docs/loops).
