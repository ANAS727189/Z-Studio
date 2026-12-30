# Lexer and parser

The first two steps of the compiler turn a text into a tree that shows how the program is put together.

This is the example:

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

## Tokens

To a computer, a program is one long row of characters. The lexer cuts it into tokens. A token is the smallest piece that means something: a word, a number, a string or a symbol. These are the first ones of the example:

| Token | Text | Line |
|---|---|---|
| `START` | `start` | 1 |
| `LET` | `let` | 2 |
| `IDENT` | `n` | 2 |
| `EQ` | `=` | 2 |
| `NUMBER` | `3` | 2 |
| `WHILE` | `while` | 3 |
| `IDENT` | `n` | 3 |
| `GT` | `>` | 3 |
| `NUMBER` | `0` | 3 |
| `LBRACE` | `{` | 3 |

`IDENT` is short for identifier, which means a name. There is also a `NEWLINE` token at the end of each line, left out here. Spaces and comments don't become tokens.

### How the lexer works

It looks at one character and decides from that what is coming:

- A letter or `_`: read on while there are letters, digits and `_`. If the word is in the list of keywords, it is a keyword. If not, it is a name.
- A digit: read a number. After `0x`, `0b` or `0o`, other digits are allowed.
- A `"`: read up to the next `"`. If the line ends first, report a string that is never closed.
- A symbol such as `+`: look at the next character too. `+`, `++` and `+=` are three different tokens.

The lexer always takes the longest token it can. That is why `x--` is a name and `--`, not a name and two minus signs.

Every token remembers its line and column. That is where the positions in error messages come from.

## Grammar

The parser checks the order of the tokens. The rules for that are called a grammar. These are the rules of Z--, where `*` means any number of times, `?` means it can be left out and `|` means or. A line end or `;` can follow every statement.

```text
program    = "start" statement* "end"

statement  = "let" NAME ( "=" expression )?
           | target ( "=" | "+=" | "-=" | "*=" | "/=" | "%=" ) expression
           | "print" expression
           | "input" "(" NAME ")"
           | "if" expression block ( "else" ( if-statement | block ) )?
           | "while" expression block
           | "for" "let"? NAME "=" expression "," expression "," step block
           | "break" | "continue"
           | "return" expression?
           | "fun" NAME "{" ( "arg" "=" "(" names? ")" )? statement* "}"
           | expression

block      = "{" statement* "}"
target     = NAME | NAME "[" expression "]"
step       = NAME ( "++" | "--" )
           | NAME ( "=" | "+=" | "-=" | "*=" | "/=" | "%=" ) expression

expression = and ( "||" and )*
and        = bit-or ( "&&" bit-or )*
bit-or     = bit-xor ( "|" bit-xor )*
bit-xor    = bit-and ( "^" bit-and )*
bit-and    = comparison ( "&" comparison )*
comparison = sum ( ( "==" | "!=" | "<" | "<=" | ">" | ">=" ) sum )*
sum        = product ( ( "+" | "-" ) product )*
product    = unary ( ( "*" | "/" | "%" ) unary )*
unary      = ( "++" | "--" | "-" | "+" | "!" ) unary | postfix
postfix    = primary ( "++" | "--" )*
primary    = NUMBER | STRING | "true" | "false" | "(" expression ")"
           | NAME | NAME "(" list? ")" | NAME "[" expression "]"
           | "[" list? "]"
```

`names` and `list` are names and expressions with commas between them.

## One function for each rule

The parser has a function for almost every rule, and the functions call each other the way the rules do. This is called recursive descent. Here is the one for products, a little shortened:

```js title="Compiler/src/parser.js"
term() {
  let node = this.unary();
  while (this.checkToken(TokenType.ASTERISK) || this.checkToken(TokenType.SLASH) || this.checkToken(TokenType.MOD)) {
    const op = this.currToken;
    this.nextToken();
    node = new ast.BinOpNode(node, op, this.unary());
  }
  return node;
}
```

It reads one operand. As long as there is a `*`, `/` or `%`, it reads another one and puts both in a new node. The first pair ends up deepest in the tree, so the work goes from left to right.

The function for sums calls this one for each of its operands. So `2 + 3 * 4` is a sum of `2` and a whole product, and the multiplication goes first. The order of the rules decides [which operator goes first](/docs/operators#which-operator-goes-first), and nothing else is needed.

To choose a rule, the parser looks at the current token and at most the next one. A `while` can only start a loop. A name followed by `=` can only be an assignment.

## The syntax tree

The result is the abstract syntax tree, or AST. For the example it looks like this in the [Compiler panel](/docs/compiler-panel):

```text
Program
  Let n
    Number 3
  While
    condition: BinOp >
      Variable n
      Number 0
    body
      Print
        BinOp *
          Variable n
          Variable n
      Expression
        Postfix --
          Variable n
```

It is called abstract because brackets, commas and line ends are gone. Their work is done: the shape of the tree says what they said. The kinds of nodes are in `Compiler/src/ast.js`.

## Go on after a mistake

When a token doesn't fit, the parser reports what it expected and what it found. Then it skips tokens until one that can start or end a statement, and goes on from there. So it finds several mistakes in one go:

```zmm error
start
  let a = (1 + 2
  let b = 5
  print(b))
end
```

```output
Error at line 2, column 17: Expected ) before the end of the line
Error at line 4, column 11: Unexpected )
```

Only the first mistake on each line is reported.

If the lexer found something wrong, only its messages are shown. An unknown character confuses the parser, and its messages would not help.

## Next steps

The tree says how the program is built, but not whether it makes sense. That is the work of the [analyzer](/docs/types-and-scopes).
