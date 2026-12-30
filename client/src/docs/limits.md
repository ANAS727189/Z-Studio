# Limits

Z-- is small on purpose, and this page says how far you can go and what is not there.

## While a program runs

| What | Limit | What happens |
|---|---|---|
| Running time | 60 seconds, without the time it waits for input | The program is stopped |
| Output | 1 MB, or 1,000,000 characters | The rest is cut off, and the program keeps running |
| Calls inside each other | About 5,000 to 8,000 in Chrome | [Runtime error](/docs/errors#too-many-function-calls) |
| Length of one string | 64 MB | `Runtime error: out of memory` |
| Copying long strings, in total | 512 MB in one run | `Runtime error: out of memory` |
| One text `input` | 1,023 bytes | The rest is left for the next `input` |

The number of calls depends on the browser and on how many variables the function has.

## Values

| What | Limit |
|---|---|
| Whole numbers that are always exact | Up to 9,007,199,254,740,992 |
| Largest number | About 1.8 followed by 308 digits. Beyond it is `inf` |
| Digits shown by `print` | 10, but whole numbers below 1,000,000,000,000,000 are shown in full |
| Bitwise operators | 64-bit whole numbers with a sign |
| Size of an array | Fixed when you write it. There is no set maximum |

## Share links

The code and the input can each be up to 64 KB. A link longer than 8,000 characters still works, but some apps cut it off. See [Sharing](/docs/sharing).

## Not in the language

| You might miss | What you can do |
|---|---|
| Length of a string or array, characters of a string | Keep the size in a variable, and characters in an array |
| Arrays that grow, arrays in arrays | Make one large array and count how much of it you use |
| Arrays as parameters or return values | Use a global array |
| Rounding, square roots, sine | Write a [function](/docs/functions). `x \| 0` cuts off decimals |
| Turning text into a number | Read it as a number with `input` |
| Random numbers, date and time | Nothing. [Typed input](/docs/running-in-the-browser#input-while-a-program-runs) works only because a program always does the same with the same input |
| Printing without ending the line | Build the line in a string, then print it |
| Structures, classes, modules, files | Nothing. For these, try one of the [other languages](/docs/other-languages) |

This square root shows how far you get with what is there. It is Newton's method: start with a guess and improve it.

```zmm input="2"
start
  fun squareRoot {
    arg = (x)
    let guess = x
    for i = 0, i < 30, i++ {
      guess = (guess + x / guess) / 2
    }
    return guess
  }

  let n
  input(n)
  print(squareRoot(n))
end
```

```output
1.414213562
```

## On the server

Programs in other languages, and Z-- programs sent to the API, have limits of their own. See [Server](/docs/server#limits-on-programs).
