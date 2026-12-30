# Arrays

An array holds a fixed number of values of the same type under one name.

```zmm
start
  let temps = [31, 28, 33]
  print(temps[0])

  temps[1] = 30
  print(temps[1])
end
```

```output
31
30
```

## Create an array

Write the values in square brackets, with commas between them, and assign them to a variable:

```zmm
let primes = [2, 3, 5, 7]
let colors = ["red", "green", "blue"]
let x = 10
let mixed = [x, x * 2, 0.5, true]
```

All elements have to be of the same type: only numbers (`true` and `false` count as numbers) or only strings. An array can't contain other arrays, and the whole list has to be on one line.

## Read and change an element

The number in the brackets is the index. The first element has index `0`, so an array of three has the indexes `0`, `1` and `2`.

```zmm
start
  let scores = [10, 20, 30]
  scores[0] += 5
  scores[2]++
  print(scores[0] + scores[1] + scores[2])
end
```

```output
66
```

An index can be any expression that gives a number. A decimal is cut off, so `scores[1.9]` is `scores[1]`.

## Stay inside the array

An index that does not exist stops the program:

```zmm error
start
  let scores = [10, 20, 30]
  print("Reading")
  print(scores[3])
end
```

```output
Reading

Runtime error at line 4: index 3 is out of bounds for scores (size 3)
```

Negative indexes don't count from the end. They are errors too.

## Go through an array

There is no way to ask an array for its size, so keep it in a variable:

```zmm
start
  let names = ["Asha", "Ben", "Chitra"]
  let size = 3

  for i = 0, i < size, i++ {
    print(i + 1 + ". " + names[i])
  }
end
```

```output
1. Asha
2. Ben
3. Chitra
```

## The size is fixed

You can't add or remove elements. You can replace all of them at once with a list of the same size:

```zmm
start
  let pair = [1, 2]
  pair = [pair[1], pair[0]]
  print(pair[0] + " " + pair[1])
end
```

```output
2 1
```

If you don't know how many values will come, make the array large enough and count how many you use:

```zmm input="4 8 15 0"
start
  let stack = [0, 0, 0, 0, 0, 0, 0, 0]
  let used = 0
  let n

  input(n)
  while n != 0 && used < 8 {
    stack[used] = n
    used++
    input(n)
  }

  print("Read " + used + " numbers, the last was " + stack[used - 1])
end
```

```output
Read 3 numbers, the last was 15
```

## Arrays and functions

You can't pass an array to a function or return one. A function can read and change a global array:

```zmm
start
  let marks = [40, 75, 62]

  fun raise {
    arg = (points)
    for i = 0, i < 3, i++ {
      marks[i] += points
    }
  }

  raise(5)
  print(marks[0] + " " + marks[1] + " " + marks[2])
end
```

```output
45 80 67
```

A function can also have an array of its own. Every call gets a new one.

## Copy an array

An array name without an index is not a value. You can't write `b = a`, print a whole array or compare two of them:

```zmm error
start
  let a = [1, 2]
  let b = a
end
```

```output
Error at line 3, column 11: a is an array, so it needs an index, like a[0]
```

Copy the elements instead:

```zmm
start
  let a = [1, 2]
  let b = [a[0], a[1]]
  b[0] = 9
  print(a[0])
end
```

```output
1
```

## Next steps

- [Loops](/docs/loops) go through arrays.
- The [examples](/docs/examples) have a bubble sort and a prime sieve that use arrays.
