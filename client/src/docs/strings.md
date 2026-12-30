# Strings

A string is a piece of text between double quotes.

```zmm
start
  let city = "Hubli"
  print("Welcome to " + city)
end
```

```output
Welcome to Hubli
```

## Write a string

Use double quotes. Single quotes give an error. The string has to end on the line where it starts, and it can hold any character except a double quote, a tab or a line end:

```zmm
start
  print("It's 5 o'clock")
  print("नमस्ते")
  print("")
end
```

```output
It's 5 o'clock
नमस्ते

```

There are no escape codes. In many languages `\n` means a new line, but here it is a backslash and an `n`:

```zmm
start
  print("a\nb")
end
```

```output
a\nb
```

To print two lines, use `print` twice.

## Join text and numbers

`+` joins two strings. If one side is a number, it is turned into text first, the way `print` shows it.

```zmm
start
  let items = 3
  print("You have " + items + " items")
  print("A third is " + 1 / 3)
end
```

```output
You have 3 items
A third is 0.3333333333
```

`+` works from left to right, and as soon as one side is a string, the result is a string. That can surprise you:

```zmm
start
  print("Sum: " + 1 + 2)
  print("Sum: " + (1 + 2))
  print(1 + 2 + " is the sum")
end
```

```output
Sum: 12
Sum: 3
3 is the sum
```

Put brackets around a sum that comes after text. `*`, `/` and `%` don't need them, because they are worked out before `+`.

## Build a string

`+=` adds to the end. Since `print` always ends the line, this is how you put several things on one line:

```zmm
start
  let line = ""
  for i = 1, i <= 5, i++ {
    line += i + " "
  }
  print(line)
end
```

```output
1 2 3 4 5 
```

To turn a number into a string, join it with an empty one: `"" + 42` is `"42"`. The other direction is not possible.

## Compare strings

`==` and `!=` check whether two strings are the same. Upper and lower case count as different.

`<`, `>`, `<=` and `>=` compare in the order of the characters, one by one. It is like a dictionary, except that all capital letters come before all small ones, and digits come before both:

```zmm
start
  print("apple" < "banana")
  print("apple" < "apples")
  print("Zoo" < "apple")
  print("10" < "9")
  print("yes" == "Yes")
end
```

```output
1
1
1
1
0
```

`"10" < "9"` is true because the character `1` comes before `9`. You can't compare a string with a number:

```zmm error
start
  let answer = "42"
  if answer == 42 {
    print("same")
  }
end
```

```output
Error at line 3, column 13: == can't compare a string with a number
```

## What strings can't do

- You can't get a single character or the length of a string.
- You can't search, split or replace.
- `-`, `*`, `/`, `%` and the other operators need numbers.
- A string can't be a condition. Write `if name != ""` instead of `if name`.

To work with separate characters, keep them in an [array](/docs/arrays) of strings.

## Next steps

- [Arrays](/docs/arrays) can hold strings.
- [Input and output](/docs/input-and-output#read-text) shows how to read text.
