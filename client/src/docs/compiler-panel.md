# Compiler panel

The Compiler panel shows what the compiler makes of your Z-- program, step by step, while you type.

![The editor with a bubble sort on the left. The Compiler panel on the right shows its WebAssembly, with the line for print highlighted](/z-studio-editor.webp)

## Open the panel

Open a Z-- file and choose **Compiler** above the output box. **Run** takes you back to the input and output. The panel is only there for Z--, because the other languages are compiled on a server.

You don't have to run the program. The panel follows your changes.

## The five tabs

The tabs are in the order in which the compiler works, except that the last three are made from the same tree:

| Tab | What you see | More |
|---|---|---|
| **Tokens** | The words and symbols of your program, each with its kind | [Lexer and parser](/docs/lexer-and-parser#tokens) |
| **AST** | The structure of the program, as a tree | [Lexer and parser](/docs/lexer-and-parser#the-syntax-tree) |
| **LLVM IR** | A low-level language used by many compilers | [Code generation](/docs/code-generation#llvm-ir) |
| **C** | The same program in C | [Code generation](/docs/code-generation#c) |
| **WebAssembly** | What runs when you press **Run Code**, written as text | [Code generation](/docs/code-generation#webassembly) |

## Find where a line came from

Every token, tree node and generated line knows the piece of your program it was made from:

- Click something in the panel, and that piece is highlighted in the editor.
- Move the cursor in the editor, and the matching part of the panel is highlighted.

Try it with this program. Click `i++` in the editor, then look at each tab.

```zmm
start
  for i = 1, i <= 3, i++ {
    print(i * i)
  }
end
```

```output
1
4
9
```

## Use the keyboard

| Keys | What they do |
|---|---|
| Up, Down | Go to the previous or next item |
| Left, Right | In the tree, close or open a branch. In the tokens, go back or forward |
| Enter | Put the cursor on that place in the editor |

## The parts that are folded

The generated code starts with a part that is not from your program. It has functions for things like printing a number or checking an index. The panel folds it into a line such as **Runtime library (78 lines)**. Click that line to read it.

## When there is a mistake

A program with an error has no generated code. The panel then keeps the last version that worked, paler than usual, with the line "From the last version that compiled." The tokens are always up to date, because they can be made from any text.

If there is no earlier version, the panel shows the first error.

## Things to try

1. Write `print(1 + 2 * 3)` and look at the tree. The multiplication is deeper, so it goes first.
2. Add brackets, `(1 + 2) * 3`, and see how the tree changes. The brackets themselves are gone.
3. Change a number to a string and see how the C code changes.
4. Read an array element and look for the check of the index.

## Next steps

[How the compiler works](/docs/compiler) explains each step with one small program.
