# Loops

Loops run the same code several times: `for` counts, and `while` goes on as long as a condition is true.

```zmm
start
  for i = 1, i <= 3, i++ {
    print("Lap " + i)
  }
end
```

```output
Lap 1
Lap 2
Lap 3
```

## For

A `for` loop has three parts, with commas between them:

| Part | Example | When it runs |
|---|---|---|
| First value | `i = 1` | Once, before the loop |
| Condition | `i <= 3` | Before every turn. The loop ends when it is false |
| Step | `i++` | After every turn |

The parts have commas, not semicolons, and there are no brackets around them. You don't have to declare the counter first. `for let i = 0, ...` is also allowed and means the same.

The step can be `i++`, `i--`, `i += 2` and the like, or an assignment such as `i = i * 2`. It can't be `++i`.

```zmm
start
  for i = 10, i > 0, i -= 4 {
    print(i)
  }
  for i = 1, i < 50, i = i * 3 {
    print(i)
  }
end
```

```output
10
6
2
1
3
9
27
```

The counter still exists after the loop. It has the value that ended it:

```zmm
start
  for i = 0, i < 3, i++ {
  }
  print(i)
end
```

```output
3
```

## While

Use `while` when you don't know how many turns you need:

```zmm
start
  let amount = 100
  let years = 0

  while amount < 200 {
    amount *= 1.07
    years++
  }

  print("Doubled after " + years + " years")
end
```

```output
Doubled after 11 years
```

The condition is checked before every turn, so the block may not run at all.

## Leave a loop

`break` ends the loop at once:

```zmm
start
  let n = 91
  let divisor = 2

  while divisor < n {
    if n % divisor == 0 {
      break
    }
    divisor++
  }

  print(n + " can be divided by " + divisor)
end
```

```output
91 can be divided by 7
```

## Skip a turn

`continue` jumps to the next turn. In a `for` loop the step still runs:

```zmm
start
  for i = 1, i <= 5, i++ {
    if i == 3 {
      continue
    }
    print(i)
  }
end
```

```output
1
2
4
5
```

## Loops inside loops

Give each loop its own counter. `break` and `continue` affect only the innermost loop.

```zmm
start
  for row = 1, row <= 3, row++ {
    let line = ""
    for column = 1, column <= 4, column++ {
      line += row * column + " "
    }
    print(line)
  }
end
```

```output
1 2 3 4 
2 4 6 8 
3 6 9 12 
```

A `let` in a loop runs on every turn, so `line` starts empty for each row. That is also true for `let count` without a value: it sets `count` back to `0`.

> [!WARNING]
> Blocks have no scope of their own. If both loops use `i`, they share one variable, and the outer loop goes wrong.

## Loops that never end

`while true` runs until a `break`. If there is none, or the condition never becomes false, the program keeps running. Press **Stop**. After 60 seconds the editor stops it for you:

```text
Stopped after 60 seconds. Is there a loop that never ends?
```

The usual reason is a `while` loop that doesn't change the variable in its condition.

## Next steps

- [Arrays](/docs/arrays#go-through-an-array) shows how to go through a list.
- [Functions](/docs/functions) lets you name a loop and use it again.
