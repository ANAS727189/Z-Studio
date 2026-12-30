# Code generation

The last step walks through the checked tree and writes code: C, LLVM IR or WebAssembly.

Here is the example again. All code on this page is what the compiler really makes of it.

```zmm
start
  let n = 3
  while n > 0 {
    print(n * n)
    n--
  }
end
```

```output
9
4
1
```

## Visit every node

Each generator has a function for every kind of node. To generate a `while`, it writes the start of a loop, visits the condition, visits each statement in the body, and writes the end. The nodes inside take care of themselves. This way of working is called the visitor pattern.

Here is the function for multiplication and the like in the C generator, shortened:

```js title="Compiler/src/visitor.js"
visit_BinOpNode(node) {
  const left = this.visit(node.left);
  const right = this.visit(node.right);
  return `(${left} ${OPERATORS[node.op.tokenKind]} ${right})`;
}
```

## C

C is the closest to what you wrote:

```c
double var_n = 0.0;

int main(void) {
    var_n = 3.0;
    while ((double)(var_n > 0.0)) {
        zmm_print_number((var_n * var_n));
        (void)(var_n--);
    }
    return 0;
}
```

- `n` became `var_n`, so that a variable called `int` or `main` can't clash with a word that C uses.
- Every number is a `double`, a 64-bit float.
- There are more brackets than needed. They are always right, and nobody has to think about which are not.
- `(void)` tells the C compiler that the value of `n--` is not used on purpose.

`zmm_print_number` is not part of C. It belongs to the runtime library: a small set of functions that the compiler puts in front of every program. This one prints whole numbers without a decimal point.

## LLVM IR

LLVM is a set of tools that many compilers use, among them those of Rust and Swift. Its language is called IR, for intermediate representation. It is lower than C and higher than the instructions of a processor.

```llvm
@var.n = global double 0.000000

define i32 @main() {
entry:
store double 3.000000, double* @var.n
br label %while_cond.0
while_cond.0:
%n.3 = load double, double* @var.n
%cmptmp.4 = fcmp ogt double %n.3, 0.000000
%booltmp.5 = uitofp i1 %cmptmp.4 to double
%boolcond.6 = fcmp une double %booltmp.5, 0.000000
br i1 %boolcond.6, label %while_body.1, label %while_cont.2
while_body.1:
%n.7 = load double, double* @var.n
%n.8 = load double, double* @var.n
%multmp.9 = fmul double %n.7, %n.8
call void @zmm.print_number(double %multmp.9)
%oldval.10 = load double, double* @var.n
%update.11 = fsub double %oldval.10, 1.000000
store double %update.11, double* @var.n
br label %while_cond.0
while_cont.2:
ret i32 0
}
```

### No loops, only jumps

There is no `while` here. The code is divided into blocks, each with a label such as `while_cond.0:`. A block ends with a jump, called `br` for branch:

- `br label %while_cond.0` always jumps.
- `br i1 %boolcond.6, label %while_body.1, label %while_cont.2` jumps to the first label if the condition is true, and to the second if not.

The body ends with a jump back to the condition. That makes it a loop. `if`, `for`, `break` and `continue` are made from the same jumps.

### One operation on a line

`n * n` takes three lines: load `n`, load it again, multiply. Each result gets a name that starts with `%`, and that name is used only once on the left of `=`. This is called static single assignment, or SSA. It makes the code easy for LLVM to improve.

The number at the end of each name comes from one counter, so no two are the same.

### More work than needed

`n > 0` is true or false, but in Z-- that is the number 1 or 0. So the code turns the answer into a number (`uitofp`) and then checks whether that number is not 0 (`fcmp une`). A person would skip this. The generator treats all conditions the same way, and LLVM can clean up afterwards.

## WebAssembly

WebAssembly is a stack machine. Instructions take their values from a stack, a pile where you can only reach the top, and put the result back on it. `n * n` is: put `n` on the stack, put `n` on it again, and `f64.mul` replaces both with their product.

```wasm
global.get $n
global.get $n
f64.mul
call $print_number
```

`f64` is a 64-bit float. This is the whole main program:

```wasm
(func $main
  f64.const 3
  global.set $n
  block $block1
    loop $loop2
      global.get $zmm.waiting
      if
        call $count_step
      end
      global.get $n
      f64.const 0
      f64.gt
      i32.eqz
      br_if $block1
      block $block3
        global.get $n
        global.get $n
        f64.mul
        call $print_number
        global.get $n
        global.get $n
        f64.const 1
        f64.sub
        global.set $n
        drop
      end
      br $loop2
    end
  end
)
```

### Blocks instead of labels

WebAssembly has no free jumps. `br` can only leave a `block`, or go back to the start of a `loop`:

- `br_if $block1` leaves the loop when the condition is false. `i32.eqz` turns true into false and the other way round. `break` jumps to the same place.
- `br $loop2` starts the next turn.
- `$block3` is around the body. `continue` leaves it, and in a `for` loop the step comes right after it.

### The value nobody uses

`n--` is an expression with a value: what `n` was before. So the code puts `n` on the stack twice, once for the result and once to subtract from. Here the result is not needed, and `drop` throws it away.

### Letting the page keep up

The three lines with `$zmm.waiting` are not from your program. They let long calculations stop for a moment to show what was printed. See [Running in the browser](/docs/running-in-the-browser#show-output-early).

### Text and bytes

What you see here is the readable form of WebAssembly. The compiler writes the binary form directly, one byte or a few for each instruction. `f64.mul` is the byte `a2`. The panel translates those bytes back into text. For this program the module is 548 bytes.

## Strings and arrays

| | C | LLVM IR | WebAssembly |
|---|---|---|---|
| Number | `double` | `double` | `f64` |
| String | `const char *` | `i8*` | `externref`, a value that belongs to JavaScript |
| Array of numbers | A C array | An LLVM array | A piece of the module's memory |
| Array of strings | A C array of pointers | An LLVM array of pointers | A piece of a table |

Before an array element is used, all three check the index. If it is too large, they stop with a runtime error that names the line. The line number is written into the code at compile time.

## See it for your own program

Open the [Compiler panel](/docs/compiler-panel) in the editor. For the complete files, [compile from the command line](/docs/run-locally#compile-from-the-command-line).

## Next steps

[Running in the browser](/docs/running-in-the-browser) shows what happens with the WebAssembly.
