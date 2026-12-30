# Conditions

Use `if` and `else` to run different code in different cases.

```zmm input="82"
start
  let score
  input(score)

  if score >= 50 {
    print("Passed")
  } else {
    print("Try again")
  }
end
```

```output
Passed
```

## If

The condition goes between `if` and `{`. You don't need brackets around it, but you can add them. The `{ }` are always needed, also around a single statement.

```zmm
if x > 0 {
  print("positive")
}
```

## Else if

Check more cases with `else if`. They are tried from top to bottom, and only the first one that is true runs:

```zmm input="82"
start
  let score
  input(score)

  if score >= 90 {
    print("A")
  } else if score >= 75 {
    print("B")
  } else if score >= 50 {
    print("C")
  } else {
    print("F")
  }
end
```

```output
B
```

Write it as two words. `elseif` and `elif` don't exist, and there is no `switch`.

## What counts as true

A condition is a number. `0` is false and every other number is true, including negative ones:

```zmm
start
  let lives = 3
  if lives {
    print("Still playing")
  }

  let isPaused = false
  if !isPaused {
    print("Not paused")
  }
end
```

```output
Still playing
Not paused
```

A string is not a condition. Compare it with something:

```zmm
if name != "" {
  print("Hello " + name)
}
```

## Combine conditions

`&&` means and, `||` means or, `!` means not:

```zmm
start
  let year = 2028
  if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) {
    print(year + " is a leap year")
  }
end
```

```output
2028 is a leap year
```

`&&` goes before `||`, so the brackets are needed here. See [which operator goes first](/docs/operators#which-operator-goes-first).

## Compare with two equals signs

`=` sets a variable and `==` compares. A single `=` in a condition is an error:

```zmm error
start
  let x = 5
  if x = 5 {
    print("five")
  }
end
```

```output
Error at line 3, column 8: Expected { before =
```

## Conditions as values

A comparison gives `1` or `0`, and you can keep it in a variable or return it from a function:

```zmm
start
  fun isEven {
    arg = (n)
    return n % 2 == 0
  }

  let ready = isEven(10)
  print(ready)
end
```

```output
1
```

## Next steps

[Loops](/docs/loops) use the same conditions to repeat code.
