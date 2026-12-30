# Examples

These are the twelve programs behind the Examples button in the editor.

Run them here, or open them in the [editor](/z-studio/code-editor) with **Examples**. There each one opens in a new tab, so your own files stay as they are.

## Hello

Variables, `print` and joining text with `+`.

```zmm
start
  // Every program sits between start and end.
  let name = "Z--"
  let n = 7

  print("Hello from " + name + "!")

  // + also joins a string with a number.
  print("Twice " + n + " is " + n * 2)
  print("Half of " + n + " is " + n / 2)
end
```

```output
Hello from Z--!
Twice 7 is 14
Half of 7 is 3.5
```

## Rectangle

Reads two numbers and does arithmetic with them. Try two equal numbers. See [Input and output](/docs/input-and-output).

```zmm input="6 4"
start
  // Reads two numbers from Standard Input.
  let width
  let height
  input(width)
  input(height)

  print("Width: " + width)
  print("Height: " + height)
  print("Area: " + width * height)
  print("Perimeter: " + 2 * (width + height))

  if width == height {
    print("It is a square.")
  } else {
    print("Width / height: " + width / height)
  }
end
```

```output
Width: 6
Height: 4
Area: 24
Perimeter: 20
Width / height: 1.5
```

## FizzBuzz

Prints Fizz for multiples of 3, Buzz for multiples of 5 and FizzBuzz for both. It builds each word in a string. See [Conditions](/docs/conditions).

```zmm
start
  // Multiples of 3 become Fizz, multiples of 5 become Buzz.
  for i = 1, i <= 20, i++ {
    let word = ""
    if i % 3 == 0 {
      word += "Fizz"
    }
    if i % 5 == 0 {
      word += "Buzz"
    }

    // Still empty, so it was a multiple of neither.
    if word == "" {
      word += i
    }
    print(word)
  }
end
```

```output
1
2
Fizz
4
Buzz
Fizz
7
8
Fizz
Buzz
11
Fizz
13
14
FizzBuzz
16
17
Fizz
19
Buzz
```

## Functions

Two functions with parameters and return values, one for numbers and one for strings. See [Functions](/docs/functions).

```zmm
start
  // Parameters are listed in arg.
  fun power {
    arg = (base, exponent)
    let result = 1
    for i = 0, i < exponent, i++ {
      result *= base
    }
    return result
  }

  // A function can return a string and take one too.
  fun repeat {
    arg = (text, times)
    let result = ""
    for i = 0, i < times, i++ {
      result += text
    }
    return result
  }

  print(repeat("-", 16))
  for n = 0, n <= 10, n += 2 {
    print("2 to the " + n + " = " + power(2, n))
  }
  print(repeat("-", 16))
end
```

```output
----------------
2 to the 0 = 1
2 to the 2 = 4
2 to the 4 = 16
2 to the 6 = 64
2 to the 8 = 256
2 to the 10 = 1024
----------------
```

## Triangle

Nested loops that build each line as a string, because `print` always ends the line. See [Loops](/docs/loops#loops-inside-loops).

```zmm
start
  // print always ends the line, so each row is built as one string.
  let rows = 8

  for row = 1, row <= rows, row++ {
    let line = ""
    for space = row, space < rows, space++ {
      line += " "
    }
    for star = 0, star < row, star++ {
      line += "* "
    }
    print(line)
  }
end
```

```output
       * 
      * * 
     * * * 
    * * * * 
   * * * * * 
  * * * * * * 
 * * * * * * * 
* * * * * * * *
```

## Greatest common divisor

Euclid's algorithm finds the largest number that divides both of two numbers. The program prints every step.

```zmm input="1071 462"
start
  // Euclid's algorithm: replace the pair (a, b) with (b, a % b) until b is 0.
  fun gcd {
    arg = (a, b)
    while b != 0 {
      let rest = a % b
      print(a + " % " + b + " = " + rest)
      a = b
      b = rest
    }
    return a
  }

  let a
  let b
  input(a)
  input(b)

  let divisor = gcd(a, b)
  print("Greatest common divisor: " + divisor)
  print("Least common multiple: " + a * b / divisor)
end
```

```output
1071 % 462 = 147
462 % 147 = 21
147 % 21 = 0
Greatest common divisor: 21
Least common multiple: 23562
```

## Collatz

Halve a number if it is even. Otherwise multiply it by 3 and add 1. Repeat until you reach 1. Try other start values.

```zmm input="27"
start
  // Halve even numbers, turn odd ones into 3n + 1.
  // Every number tried so far ends at 1. Nobody has proved that all of them do.
  let n
  input(n)

  let path = "" + n
  let steps = 0
  let highest = n

  while n > 1 {
    if n % 2 == 0 {
      n /= 2
    } else {
      n = 3 * n + 1
    }
    if n > highest {
      highest = n
    }
    path += " " + n
    steps++
  }

  print(path)
  print("Steps: " + steps)
  print("Highest: " + highest)
end
```

```output
27 82 41 124 62 31 94 47 142 71 214 107 322 161 484 242 121 364 182 91 274 137 412 206 103 310 155 466 233 700 350 175 526 263 790 395 1186 593 1780 890 445 1336 668 334 167 502 251 754 377 1132 566 283 850 425 1276 638 319 958 479 1438 719 2158 1079 3238 1619 4858 2429 7288 3644 1822 911 2734 1367 4102 2051 6154 3077 9232 4616 2308 1154 577 1732 866 433 1300 650 325 976 488 244 122 61 184 92 46 23 70 35 106 53 160 80 40 20 10 5 16 8 4 2 1
Steps: 111
Highest: 9232
```

## Towers of Hanoi

Moves a tower of disks between three pegs. The function solves a tower of four by solving a tower of three twice. See [Recursion](/docs/functions#recursion).

```zmm
start
  // Move a tower from A to C, one disk at a time, never a larger disk on a smaller one.
  let moves = 0

  fun hanoi {
    arg = (disks, from, to, spare)
    if disks == 0 {
      return 0
    }
    // Clear the way, move the largest disk, then put the rest back on top.
    hanoi(disks - 1, from, spare, to)
    moves++
    print(moves + ". disk " + disks + ": " + from + " -> " + to)
    hanoi(disks - 1, spare, to, from)
    return 0
  }

  hanoi(4, "A", "C", "B")
  print("Done in " + moves + " moves.")
end
```

```output
1. disk 1: A -> B
2. disk 2: A -> C
3. disk 1: B -> C
4. disk 3: A -> B
5. disk 1: C -> A
6. disk 2: C -> B
7. disk 1: A -> B
8. disk 4: A -> C
9. disk 1: B -> C
10. disk 2: B -> A
11. disk 1: C -> A
12. disk 3: B -> C
13. disk 1: A -> B
14. disk 2: A -> C
15. disk 1: B -> C
Done in 15 moves.
```

## Bubble sort

Sorts an array by swapping neighbours, and shows it after every pass. See [Arrays](/docs/arrays).

```zmm
start
  // Swap neighbours that are in the wrong order. After each pass the largest
  // number left has reached its place, so the next pass can stop earlier.
  let values = [42, 7, 19, 3, 88, 25, 61, 10]
  let size = 8

  // Arrays cannot be passed to functions, but functions can read global ones.
  fun show {
    arg = (label)
    let line = label
    for i = 0, i < size, i++ {
      line += " " + values[i]
    }
    print(line)
  }

  show("Start: ")

  for last = size - 1, last > 0, last-- {
    let swapped = false
    for i = 0, i < last, i++ {
      if values[i] > values[i + 1] {
        let held = values[i]
        values[i] = values[i + 1]
        values[i + 1] = held
        swapped = true
      }
    }
    if !swapped {
      break
    }
    show("Pass " + (size - last) + ":")
  }

  show("Sorted:")
end
```

```output
Start:  42 7 19 3 88 25 61 10
Pass 1: 7 19 3 42 25 61 10 88
Pass 2: 7 3 19 25 42 10 61 88
Pass 3: 3 7 19 25 10 42 61 88
Pass 4: 3 7 19 10 25 42 61 88
Pass 5: 3 7 10 19 25 42 61 88
Sorted: 3 7 10 19 25 42 61 88
```

## Prime sieve

The sieve of Eratosthenes crosses out the multiples of each prime. What is left is prime.

```zmm
start
  // Sieve of Eratosthenes: cross out the multiples of each prime.
  let limit = 40

  // One slot for each number from 0 to 39. 1 means crossed out.
  let crossed = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
  let found = ""
  let count = 0

  for n = 2, n < limit, n++ {
    if crossed[n] {
      continue
    }
    found += " " + n
    count++
    // Smaller multiples were already crossed out by smaller primes.
    for multiple = n * n, multiple < limit, multiple += n {
      crossed[multiple] = 1
    }
  }

  print("Primes below " + limit + ":" + found)
  print("Count: " + count)
end
```

```output
Primes below 40: 2 3 5 7 11 13 17 19 23 29 31 37
Count: 12
```

## Rule 30

A row of cells where each new cell depends on the three above it. A whole row is one number, worked out with [bitwise operators](/docs/operators#bitwise).

```zmm
start
  // Rule 30, a cellular automaton. A new cell is: left XOR (middle OR right).
  // Each row is one number whose binary digits are the cells, so a whole row
  // is worked out with a single line of bitwise math.
  let rows = 22
  let row = 1

  for r = 0, r < rows, r++ {
    // Take digits off the right end and add them to the left of the line.
    let line = ""
    let cells = row
    while cells > 0 {
      if cells % 2 == 1 {
        line = "#" + line
      } else {
        line = " " + line
      }
      cells = (cells - cells % 2) / 2
    }

    // Each row is one cell wider on both sides, so indent the early ones.
    for i = r, i < rows - 1, i++ {
      line = " " + line
    }
    print(line)

    row = (row * 4) ^ ((row * 2) | row)
  }
end
```

```output
                     #
                    ###
                   #  ##
                  #### ##
                 #   #  ##
                ### #### ##
               #  #    #  ##
              ######  #### ##
             #     ###   #  ##
            ###   #  ## #### ##
           #  ## #### #    #  ##
          #### #    # ##  #### ##
         #   # ##  ##  ###   #  ##
        ### ##  ### ###  ## #### ##
       #  #  ###  #   ### #    #  ##
      #######  ##### #  # ##  #### ##
     #      ###    # ####  ###   #  ##
    ###    #  ##  ##    ###  ## #### ##
   #  ##  #### ### ##  #  ### #    #  ##
  #### ###   #   #  ######  # ##  #### ##
 #   #   ## ### ####     ####  ###   #  ##
### ### # #   #    ##   #   ###  ## #### ##
```

## Mandelbrot set

The fractal, drawn in characters. It repeats one formula for every point and counts how long the result stays small.

```zmm
start
  // Each character is a point (cx, cy). Repeat z = z * z + c and count the
  // steps until z runs away. Points that never do are inside the set.
  let columns = 44
  let rows = 17
  let limit = 60

  // A character for each speed, from quick escapes to slow ones.
  let shades = [" ", ".", ":", "-", "=", "+", "*", "%"]

  for row = 0, row < rows, row++ {
    let cy = (row - (rows - 1) / 2) * 0.15
    let line = ""

    for column = 0, column < columns, column++ {
      let cx = column * 0.066 - 2.1
      let x = 0
      let y = 0
      let steps = 0
      while x * x + y * y <= 4 && steps < limit {
        let next = x * x - y * y + cx
        y = 2 * x * y + cy
        x = next
        steps++
      }

      if steps == limit {
        line += "@"
      } else if steps > 15 {
        line += shades[7]
      } else {
        line += shades[(steps - steps % 2) / 2]
      }
    }
    print(line)
  }
end
```

```output
        ....................................
       ................:::::-+--::::........
     ...............:::::::--+%%-:::::......
    .............::::::----=%@@@%---:::.....
   ...........:::::::--%@%%@@@@@@@@+%%+::...
   .......:::--:::---=%@@@@@@@@@@@@@@*-:::..
  ...::::::--+%%*%*=+@@@@@@@@@@@@@@@@@%-::..
  .::::::-==+%@@@@@@@@@@@@@@@@@@@@@@@@%::::.
  @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@%=-::::.
  .::::::-==+%@@@@@@@@@@@@@@@@@@@@@@@@%::::.
  ...::::::--+%%*%*=+@@@@@@@@@@@@@@@@@%-::..
   .......:::--:::---=%@@@@@@@@@@@@@@*-:::..
   ...........:::::::--%@%%@@@@@@@@+%%+::...
    .............::::::----=%@@@%---:::.....
     ...............:::::::--+%%-:::::......
       ................:::::-+--::::........
        ....................................
```
