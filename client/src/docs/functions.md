# Functions

A function is a piece of code with a name that you can run from anywhere in your program.

```zmm
start
  fun greet {
    arg = (name)
    print("Hello " + name)
  }

  greet("Ravi")
  greet("Sana")
end
```

```output
Hello Ravi
Hello Sana
```

## Define a function

Write `fun`, a name and a block. If the function takes values, the first line of the block lists them in `arg = ( )`. These are its parameters.

```zmm
fun area {
  arg = (width, height)
  return width * height
}
```

This is different from most languages, where parameters go after the name. If you write `fun area(width, height) {`, the error message reminds you.

A function without parameters leaves out the `arg` line:

```zmm
start
  fun line {
    print("----------")
  }

  line()
  print("Total: 5")
  line()
end
```

```output
----------
Total: 5
----------
```

The brackets in `line()` are needed, even when there is nothing in them.

## Return a value

`return` ends the function and gives a value back to the place that called it:

```zmm
start
  fun power {
    arg = (base, exponent)
    let result = 1
    for i = 0, i < exponent, i++ {
      result *= base
    }
    return result
  }

  print(power(2, 8))
  print(power(3, 2) + power(4, 2))
end
```

```output
256
25
```

A function that ends without `return` gives `0`, or an empty string if it returns strings somewhere else. `return` alone gives `0`.

## Call before the definition

The order does not matter. You can call a function above the place where it is defined, and two functions can call each other:

```zmm
start
  print(isEven(7))

  fun isEven {
    arg = (n)
    if n == 0 {
      return true
    }
    return isOdd(n - 1)
  }

  fun isOdd {
    arg = (n)
    if n == 0 {
      return false
    }
    return isEven(n - 1)
  }
end
```

```output
0
```

Functions have to be at the top level: not inside another function, an `if` or a loop.

## Parameters and types

Like variables, parameters keep one type, and so does the value a function returns. The compiler finds the type of a parameter from the calls:

```zmm error
start
  fun double {
    arg = (n)
    return n * 2
  }

  print(double(4))
  print(double("four"))
end
```

```output
Error at line 8, column 16: double takes a number for n elsewhere, so it can't take a string here
```

A call needs exactly as many values as there are parameters. There are no default values.

> [!NOTE]
> A parameter of a function that is never called counts as a number. If the function compares it with a string, you see an error until you add a call.

## What a function can change

Parameters are copies. Changing one does not change the variable that was passed:

```zmm
start
  let x = 1

  fun addOne {
    arg = (n)
    n++
    return n
  }

  print(addOne(x))
  print(x)
end
```

```output
2
1
```

A function can read and change global variables. `let` inside a function makes a local one. [Variables](/docs/variables#scope) has the exact rules.

Arrays can't be passed or returned, but functions can use global ones. See [Arrays and functions](/docs/arrays#arrays-and-functions).

## Recursion

A function can call itself. This is called recursion. It needs a case that stops, or it never ends.

```zmm
start
  fun factorial {
    arg = (n)
    if n <= 1 {
      return 1
    }
    return n * factorial(n - 1)
  }

  print(factorial(5))
end
```

```output
120
```

Every call that has not finished takes some memory. In Chrome you can have about 5,000 to 8,000 calls inside each other. After that the program stops:

```zmm error
start
  fun forever {
    arg = (n)
    return forever(n + 1)
  }

  forever(0)
end
```

```output
Runtime error: too many function calls inside each other. The recursion never stops, or goes too deep.
```

A loop has no such limit, so use one to count very far.

## Next steps

The [examples](/docs/examples#towers-of-hanoi) solve the Towers of Hanoi with a function that calls itself twice.
