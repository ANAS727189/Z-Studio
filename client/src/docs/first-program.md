# Your first program

Write a small Z-- program that asks for a number and answers, one step at a time.

## Say hello

Open the [editor](/z-studio/code-editor). A new file already holds this program:

```zmm
start
  print("Hello World!")
end
```

```output
Hello World!
```

Press **Run Code**. The output appears in the box on the right.

Every program begins with `start` and ends with `end`. What you write between them runs from top to bottom.

## Remember a value

`let` creates a variable, which is a name for a value. `+` joins text and numbers.

```zmm
start
  let price = 4
  let count = 3
  print("Total: " + price * count)
end
```

```output
Total: 12
```

You don't say what type a variable has. The compiler works it out from the first value. See [Variables](/docs/variables).

## Ask for input

`input(age)` reads a number and puts it in `age`. The variable has to exist first, so declare it with `let`.

```zmm input="20"
start
  let age
  print("How old are you?")
  input(age)
  print("Next year you will be " + (age + 1))
end
```

```output
How old are you?
Next year you will be 21
```

In the editor you have two ways to answer:

- Type `20` in the **Standard Input** box before you run the program.
- Leave the box empty. The program waits, and you type at the end of the output and press Enter.

The brackets around `age + 1` matter. Without them, `+` would join the text with `age` first and then add a `1` to the end of it. See [Strings](/docs/strings#join-text-and-numbers).

## Make a decision

`if` runs a block of code only when its condition is true. `else` runs when it is not.

```zmm input="16"
start
  let age
  input(age)

  if age >= 18 {
    print("You can vote.")
  } else {
    print("You can vote in " + (18 - age) + " years.")
  }
end
```

```output
You can vote in 2 years.
```

The `{` has to be on the same line as `if`. See [Conditions](/docs/conditions).

## Repeat something

`for` counts. It has three parts with commas between them: where to begin, how long to go on, and what to do after each turn.

```zmm input="7"
start
  let n
  input(n)

  for i = 1, i <= 5, i++ {
    print(n + " x " + i + " = " + n * i)
  }
end
```

```output
7 x 1 = 7
7 x 2 = 14
7 x 3 = 21
7 x 4 = 28
7 x 5 = 35
```

## When something is wrong

Mistakes are underlined in red while you type. If you run the program anyway, you get the same message with its line and column:

```zmm error
start
  let total = 5
  print(totl)
end
```

```output
Error at line 3, column 9: Undefined variable: totl. Did you mean total?
```

Click the line number in the output to jump to the mistake. [Errors](/docs/errors) explains every message.

## Next steps

- [Syntax](/docs/syntax) has the rules that hold everywhere in a program.
- [Functions](/docs/functions) lets you name a piece of code and use it again.
- [Examples](/docs/examples) has twelve programs to change and take apart.
