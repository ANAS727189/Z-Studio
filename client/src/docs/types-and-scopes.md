# Types and scopes

The third step finds out what every name stands for and what type every value has, and rejects programs that don't make sense.

This program follows all the rules of the grammar, but it can't work:

```zmm error
start
  let n = 3
  while n > 0 {
    print(m * n)
    n = "done"
  }
end
```

```output
Error at line 4, column 11: Undefined variable: m
Error at line 5, column 5: n is a number, so it can't be set to a string
```

The part that finds this is the analyzer, in `Compiler/src/analyzer.js`. It walks through the tree in three rounds.

## Collect the names

First it makes a list of all global variables: everything outside functions that gets a value with `let`, an assignment, `for` or `input`. Then it does the same for each function:

1. The parameters are local.
2. Every `let` and every `for` counter is local.
3. Any other name that gets a value is the global with that name. If there is none, it is local.

This happens before anything is checked. That is why you can call a function above its definition, and why a [local name counts in the whole function](/docs/variables#shadowing).

To look up a name, the analyzer tries the function first and then the globals. If it finds nothing, it looks for a similar name and asks "Did you mean ...?"

## Work out the types

You never write a type in Z--, but every variable has one. Finding it is called type inference. The rule is: the first type a variable gets is the one it keeps.

For `let n = 3` that is easy. With functions, types have to travel:

```zmm
start
  let word = twice("ha")
  print(word)

  fun twice {
    arg = (part)
    return part + part
  }
end
```

```output
haha
```

To know the type of `word`, you need to know what `twice` returns. That depends on `part`, and `part` gets its type from the call.

The analyzer solves this by going through the program again and again:

| Round | What it learns |
|---|---|
| 1 | `part` is a string, because of the call. So `part + part` is a string, and `twice` returns one |
| 2 | `word` is a string, because `twice` returns one |
| 3 | Nothing new, so it is done |

What has no type after that never got a value, and becomes a number.

## Check everything

Now that all types are known, the analyzer visits each statement and expression and applies the rules:

- `+` takes numbers and strings. If one side is a string, so is the result.
- The other arithmetic, logic and bitwise operators need numbers.
- Comparisons need two numbers or two strings.
- A condition has to be a number.
- A call needs the right number of values, of the right types.
- An array needs an index, except when you assign a whole list to it.
- `break` and `continue` need a loop around them, and `return` a function.

An expression with a mistake gets no type. The expression around it then says nothing, so one mistake gives one message. All messages are on the [Errors](/docs/errors) page.

## What the next step gets

The analyzer doesn't change the tree. It hands over the tree with three tables: the global variables, the functions with their local variables, and the type of each expression.

With those, the generators don't have to think. For `print` they look up the type of the value and choose between the function that prints numbers and the one that prints strings.

## Why check types at all

JavaScript would find out what `x` holds each time it uses it. Z-- decides once, before the program runs. This has two advantages:

- You hear about mistakes in parts of the program that did not run yet.
- The generated code is simple and fast. A number is just a number, and nothing has to be checked while a loop runs.

The price is that a variable can't change its type.

## Next steps

[Code generation](/docs/code-generation) turns the checked tree into code.
