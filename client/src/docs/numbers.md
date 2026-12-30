# Numbers

Z-- has one type of number, and it holds whole numbers and decimals alike.

```zmm
start
  print(7 + 2)
  print(7 / 2)
  print(0.5 * 4)
end
```

```output
9
3.5
2
```

Dividing two whole numbers does not round. `7 / 2` is `3.5`.

## Write a number

| Form | Example | Value |
|---|---|---|
| Whole number | `42` | 42 |
| Decimal | `3.14` | 3.14 |
| Hexadecimal, base 16 | `0x2A` | 42 |
| Binary, base 2 | `0b101010` | 42 |
| Octal, base 8 | `0o52` | 42 |

Write a digit on both sides of the point: `0.5`, not `.5`. Forms such as `1e5` and `1_000` don't work in code. For a negative number, put `-` in front.

## True and false

`true` is `1` and `false` is `0`. A comparison also gives `1` or `0`:

```zmm
start
  print(true)
  print(5 > 3)
  print(5 < 3)
end
```

```output
1
1
0
```

You can count with that. `(a > 0) + (b > 0)` says how many of the two are positive.

## How numbers are printed

- Whole numbers print without a decimal point.
- Other numbers print with up to 10 significant digits. Those are the digits from the first one that is not zero.
- Very large and very small numbers print with an exponent. `1e+15` means 1 followed by 15 zeros.

```zmm
start
  print(6 / 2)
  print(1 / 3)
  print(1234567890.123)
  print(999999999999999)
  print(1000000000000000)
  print(0.00001)
end
```

```output
3
0.3333333333
1234567890
999999999999999
1e+15
1e-05
```

This only changes what you see. The variable keeps all its digits.

## Precision

A number is stored as a 64-bit float, the same as `double` in C and every number in JavaScript. It has about 16 digits, and most decimals are stored as the nearest value that fits. So don't compare results with `==`:

```zmm
start
  let sum = 0.1 + 0.2
  print(sum)
  print(sum == 0.3)

  let difference = sum - 0.3
  print(difference < 0.000001 && difference > -0.000001)
end
```

```output
0.3
0
1
```

Whole numbers are exact up to 9,007,199,254,740,992, which is 2 to the power 53. Above that some are skipped.

## Remainder

`%` gives what is left after a division. The result has the sign of the left side:

```zmm
start
  print(7 % 3)
  print(-7 % 3)
  print(7 % -3)
  print(5.5 % 2)
end
```

```output
1
-1
1
1.5
```

> [!TIP]
> To test for an odd number, use `n % 2 != 0`. `n % 2 == 1` is wrong for negative odd numbers.

## Round a number

There is no function for rounding, but `% 1` gives the part after the point:

```zmm
start
  let price = 7.86
  print(price - price % 1)

  let shifted = price + 0.5
  print(shifted - shifted % 1)
end
```

```output
7
8
```

The first drops the decimals. The second rounds to the nearest whole number, for numbers that are not negative.

## Divide by zero

Dividing by zero does not stop the program. It gives one of three special values:

```zmm
start
  print(1 / 0)
  print(-1 / 0)
  print(0 / 0)
  print(5 % 0)
end
```

```output
inf
-inf
nan
nan
```

`inf` is infinity. `nan` means "not a number". Any arithmetic with `nan` gives `nan` again, and `nan` is not equal to anything, not even to itself. Check the divisor first if it can be zero:

```zmm input="10 0"
start
  let a
  let b
  input(a)
  input(b)

  if b == 0 {
    print("Can't divide by zero")
  } else {
    print(a / b)
  }
end
```

```output
Can't divide by zero
```

## Next steps

[Operators](/docs/operators) lists everything you can do with numbers.
