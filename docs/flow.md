# Z Studio - Execution Flow

## Table of Contents
1. [Big Picture Flow](#big-picture-flow)
2. [Detailed Compiler Flow](#detailed-compiler-flow)
3. [Detailed Server Flow](#detailed-server-flow)
4. [Data Transformations at Each Step](#data-transformations-at-each-step)
5. [Glossary](#glossary)

---

## Big Picture Flow

```
You type a program and press Run
        |
        v
Web worker in your browser
  source -> tokens -> AST -> types and scopes -> WebAssembly
        |
        v
WebAssembly runs, and output appears as it is printed
        |
        v
If it needs more input than the box had, it waits for a line, then runs again with it
```

The LLVM IR and C in the Compiler panel come from the same AST, and the WebAssembly there is the module that runs, printed as text. To run the IR yourself, use the command line and `lli`.

---

## Detailed Compiler Flow

This is the internal workings of the Z-- compiler.

### Phase 1: Lexical Analysis (Lexer)

**Component:** `Compiler/src/lexer.js`

**Purpose:** Convert raw text into a list of tokens.

**What is a token?** A token is a categorized piece of text.
- Text: `let x = 5`
- Tokens: `LET(keyword)`, `x(identifier)`, `=(operator)`, `5(number)`

**How it works:**

```
1. Start at position 0 of the source code string

2. Skip whitespace and comments

3. Look at current character:
   - Is it a letter? Read until non-alphanumeric → IDENT or KEYWORD
   - Is it a digit? Read until non-digit → NUMBER (check for ., 0x, 0b, 0o)
   - Is it a quote? Read until closing quote → STRING
   - Is it +? Check next char for ++ → PLUS or PLUSPLUS
   - Is it -? Check next char for -- → MINUS or MINUSMINUS
   - Is it =? Check next char for == → EQ or EQEQ
   - ... (other operators)
   - Is it {, }, (, ), [, ], ,? → Single-char token
   - Is it newline? → NEWLINE token
   - Unknown? → ERROR token

4. Return the token, advance to next position

5. Repeat until EOF (end of file)
```

**Token types defined in** `Compiler/src/token.js`:

```
Keywords (101-114):
  START, END, LET, PRINT, INPUT, IF, ELSE, WHILE, FOR, BREAK, FUN, ARG, RETURN, CONTINUE

Operators (201-213):
  EQ(=), PLUS(+), MINUS(-), ASTERISK(*), SLASH(/)
  EQEQ(==), NOTEQ(!=), LT(<), GT(>), LTEQ(<=), GTEQ(>=)
  PLUSPLUS(++), MINUSMINUS(--)

Logical & Bitwise (214-220):
  AND(&&), OR(||), MOD(%), BITAND(&), BITOR(|), BITXOR(^), NOT(!)

Compound assignment (221-225):
  PLUSEQ(+=), MINUSEQ(-=), ASTERISKEQ(*=), SLASHEQ(/=), MODEQ(%=)

Delimiters (301-307):
  LBRACE({), RBRACE(}), LPAREN((), RPAREN()))
  COMMA(,), LBRACKET([), RBRACKET(])

Literals:
  NUMBER(1, 42, 3.14)
  STRING("hello")
  BOOLEAN(true, false)
  IDENT(variable names)
```

**Example:**

Input:
```
let x = 42
```

Tokens produced:
```
[LET("let"), IDENT("x"), EQ("="), NUMBER("42"), NEWLINE("
")]
```

---

### Phase 2: Syntax Analysis (Parser)

**Component:** `Compiler/src/parser.js`

**Purpose:** Verify the token sequence follows Z-- grammar rules and build an AST.

**Method:** Recursive Descent Parsing

Each grammar construct has a function:
- `program()` - expects `start ... end`
- `statement()` - handles all statement types
- `expression()` - handles expressions
- `comparison()` - handles ==, !=, <, >, etc.
- `additive()` - handles + and -
- `term()` - handles *, /, %
- `unary()` - handles ++x, --x, +x, -x, !x
- `primary()` - handles numbers, strings, identifiers, parentheses

**Grammar rules (simplified):**

```
program      → "start" statement* "end"
statement    → let_stmt | assign_stmt | array_assign | print | input | 
               if_stmt | while_stmt | for_stmt | break | continue | fun_def | return | expr_stmt

let_stmt     → "let" IDENT [ "=" expression ]
assign_stmt  → IDENT assign_op expression
array_assign → IDENT "[" expression "]" assign_op expression
assign_op    → "=" | "+=" | "-=" | "*=" | "/=" | "%="

print        → "print" expression
input        → "input" "(" IDENT ")"

if_stmt      → "if" expression "{" statement* "}" 
               ["else" ("{" statement* "}" | if_stmt)]

while_stmt   → "while" expression "{" statement* "}"
for_stmt     → "for" ["let"] IDENT "=" expression "," expression "," increment "{" statement* "}"
increment    → IDENT (assign_op expression | "++" | "--")

break        → "break"
continue     → "continue"
fun_def      → "fun" IDENT "{" ["arg" "=" "(" [IDENT (, IDENT)*] ")"] statement* "}"
return       → "return" [expression]

expression   → logical_or
logical_or   → logical_and ( "||" logical_and )*
logical_and  → bitwise_or ( "&&" bitwise_or )*
bitwise_or   → bitwise_xor ( "|" bitwise_xor )*
bitwise_xor  → bitwise_and ( "^" bitwise_and )*
bitwise_and  → comparison ( "&" comparison )*
comparison   → additive ( ("=="|"!="|"<"|">"|"<="|">=") additive )*
additive     → term ( ("+"|"-") term )*
term         → unary ( ("*"|"/"|"%") unary )*
unary        → ("++"|"--"|"-"|"+"|"!") unary | postfix
postfix      → primary ("++" | "--")*
primary      → NUMBER | STRING | BOOLEAN | IDENT | 
               IDENT "(" [expression (, expression)*] ")" |
               IDENT "[" expression "]" |
               "[" [expression (, expression)*] "]" |
               "(" expression ")"
```

**Example:**

Input tokens:
```
[LET("let"), IDENT("x"), EQ("="), NUMBER("5"), PLUS("+"), NUMBER("3"), NEWLINE]
```

Parser produces AST:
```
LetNode
  |-- name: "x"
  |-- expr: BinOpNode
        |-- left: NumberNode(5)
        |-- op: PLUS
        |-- right: NumberNode(3)
```

---

### Phase 3: AST Representation

**Component:** `Compiler/src/ast.js`

**Purpose:** Define the tree structure that represents the program.

**All AST node types:**

```
ProgramNode
  |-- statements: ASTNode[]   (list of all statements)

LetNode
  |-- name: string
  |-- expr: ASTNode

AssignmentNode
  |-- name: string
  |-- expr: ASTNode

ArrayAssignmentNode
  |-- name: string
  |-- index: ASTNode
  |-- expr: ASTNode

PrintNode
  |-- expr: ASTNode
  |-- is_string: boolean

InputNode
  |-- name: string

IfNode
  |-- condition: ASTNode
  |-- then_block: ASTNode[]
  |-- else_block: ASTNode[] | null

WhileNode
  |-- condition: ASTNode
  |-- body: ASTNode[]

ForNode
  |-- init: ASTNode
  |-- condition: ASTNode
  |-- increment: ASTNode
  |-- body: ASTNode[]

BreakNode
  |-- (no data)

ContinueNode
  |-- (no data)

FunctionNode
  |-- name: string
  |-- params: string[]
  |-- body: ASTNode[]

CallNode
  |-- name: string
  |-- args: ASTNode[]

ReturnNode
  |-- expr: ASTNode

BinOpNode
  |-- left: ASTNode
  |-- op: TokenType
  |-- right: ASTNode

UnaryOpNode
  |-- op: TokenType
  |-- expr: ASTNode

PrefixOpNode
  |-- op: TokenType  (++ or --)
  |-- expr: ASTNode

PostfixOpNode
  |-- op: TokenType
  |-- expr: ASTNode

NumberNode
  |-- value: number

StringNode
  |-- value: string

BooleanNode
  |-- value: boolean

VarNode
  |-- name: string

ArrayLiteralNode
  |-- elements: ASTNode[]

ArrayAccessNode
  |-- name: string
  |-- index: ASTNode

ExpressionStatementNode
  |-- expr: ASTNode
```

---

### Phase 4: Code Generation

The code generation phase uses the **Visitor Pattern**. Each node type has a `visit_*` method.

**Why visitor pattern?**
Imagine walking through a tree. At each node, you do something specific:
- NumberNode → emit the number
- BinOpNode → emit left, operator, right
- PrintNode → emit printf call

This keeps the code organized and extensible.

#### Code Generator 1: C Code Generator

**Component:** `Compiler/src/visitor.js`

**Purpose:** Translate AST to C source code.

**Strategy:**

1. **Two-pass compilation:**
   - First pass: Collect all variables and their types
   - Second pass: Generate code

2. **Global vs Local:**
   - `visit_ProgramNode` separates function definitions from main code
   - Global variables go at the top
   - Functions emit to `functionDefinitions` array
   - Main code goes into `int main(void) { ... }`

3. **Variable tracking:**
   - `globalVariables`: Set of global variable names
   - `localVariables`: Map of function name → Set of local variables
   - `globalVariableTypes`: Type info for globals
   - `localVariableTypes`: Type info per function

4. **Type inference:**
   - Arrays: `[1, 2, 3]` → type `array`, size 3
   - Strings: `"hello"` → type `string`
   - Numbers/operations: type `double` (all numbers are doubles in Z--)

5. **Code emission:**
   - `addCode(line)` → adds to main code body
   - `addFunctionCode(line)` → adds to function definition

**Example output:**

Input Z--:
```
start
  let x = 5 + 3
  print(x)
end
```

Output C, after the runtime library that defines `zmm_print_number` and the other `zmm_` functions:
```c
double var_x = 0.0;

int main(void) {
    var_x = (5.0 + 3.0);
    zmm_print_number(var_x);
    return 0;
}
```

**Key mappings:**

| Z-- | C Output |
|-----|----------|
| `let x = 5` | `double var_x = 0.0;` outside `main`, and `var_x = 5.0;` in it |
| `x = x + 1` | `var_x = (var_x + 1.0);` |
| `print(42)` | `zmm_print_number(42.0);` |
| `print("hi")` | `zmm_print_string("hi");` |
| `input(x)` on line 5 | `var_x = zmm_read_number(5, "x");` |
| `if x > 5 { ... }` | `if ((double)(var_x > 5.0)) { ... }` |
| `while x > 0 { ... }` | `while ((double)(var_x > 0.0)) { ... }` |
| `for let i = 1, i < 3, i++ { ... }` | `var_i = 1.0;` then `for (; (double)(var_i < 3.0); (var_i++)) { ... }` |
| `let a = [1, 2]` | `double values[] = { 1.0, 2.0 };` copied into `var_a` |
| `a[0] = 5` on line 3 | `var_a[zmm_index(0.0, 2, 3, "a")] = 5.0;` (the index is checked) |
| `++x` | `(void)(++var_x);` |
| `x--` | `(void)(var_x--);` |
| `x + 1 * 2` | `(var_x + (1.0 * 2.0))` (with precedence) |

#### Code Generator 2: LLVM IR Generator

**Component:** `Compiler/src/llvm.js`

**Purpose:** Translate AST to LLVM Intermediate Representation.

**LLVM IR concepts you need to understand:**

1. **Instructions:** Basic operations like `add`, `load`, `store`, `call`
2. **Registers/Temporaries:** `%tmp.0`, `%tmp.1` - intermediate values
3. **Labels:** `entry:`, `if.then.0:` - jump targets
4. **Types:** `double`, `i32`, `i8*`, `i64`, `i1` (boolean)
5. **Basic Blocks:** Sequences of instructions ending with a terminator (branch/return)
6. **Functions:** Defined with `define`, called with `call`

**Strategy:**

1. **Global variables:** `@x = global double 0.000000`
2. **String constants:** `@.str.0 = private unnamed_addr constant [5 x i8] c"hi\00"`
3. **Functions:** `define double @funcName(double %arg.a, ...) { ... }`
4. **Local variables:** `%x.addr = alloca double` (allocate on stack)
5. **Load/Store:** `%val = load double, double* %x.addr`

**Example:**

Input LLVM IR for `let x = 5 + 3`:
```llvm
@x = global double 0.000000

define i32 @main() {
entry:
  %addtmp = fadd double 5.000000, 3.000000
  store double %addtmp, double* @x
  ret i32 0
}
```

**Example: Conditional (if/else) in LLVM IR:**

```llvm
; if x > 5 then print("big") else print("small")
  %cond = fcmp ogt double %x, 5.000000
  br i1 %cond, label %if.then.0, label %if.else.1

if.then.0:
  call i32 (i8*, ...) @printf(i8* getelementptr ... @.str.big)
  br label %if.end.2

if.else.1:
  call i32 (i8*, ...) @printf(i8* getelementptr ... @.str.small)
  br label %if.end.2

if.end.2:
  ret i32 0
```

**Example: Loop (while) in LLVM IR:**

```llvm
; while x > 0 { x = x - 1; }
  br label %while.cond.0

while.cond.0:
  %cond = fcmp ogt double %x, 0.000000
  br i1 %cond, label %while.body.1, label %while.end.2

while.body.1:
  %dec = fsub double %x, 1.000000
  store double %dec, double* %x.addr
  br label %while.cond.0

while.end.2:
  ret i32 0
```

**Key helpers in LLVM generator:**

- `temp(hint)` → generates `%hint.N` (e.g., `%addtmp.0`)
- `label(prefix)` → generates `prefix.N` (e.g., `if.then.0`)
- `emit(line)` → adds an instruction line
- `clean(name)` → sanitizes names for LLVM
- `doubleLiteral(value)` → converts to "5.000000" format

#### Code Generator 3: WebAssembly Generator

**Component:** `Compiler/src/wasm.js`

**Purpose:** Translate AST to a WebAssembly module, which `runWasm` in `Compiler/src/wasm-runtime.js` runs in the browser.

WebAssembly is a stack machine: an instruction takes its operands from a stack and puts its result back. `let x = 5 + 3` becomes:
```wat
f64.const 5
f64.const 3
f64.add
global.set $x
```

Loops and conditions are nested blocks instead of labels, and `break` and `continue` jump out of a block.

**Key helpers in the WebAssembly generator:**

- `emit(...parts)` → adds instructions as bytes
- `open(op)`, `close()` and `jump(block)` → start, end and leave a block
- `condition(node)` → leaves 1 or 0 for `if`, loops, `&&` and `||`
- `pushElement(node)` → checks an array index and leaves where the element is

`emit` also notes which source the instructions come from. `compileToWat` in `Compiler/src/wasm-wat.js` uses that to print the finished module as text for the WebAssembly tab.

---

## Detailed Server Flow

### Z-- Compilation Flow (Go Server Side)

**Entry point:** `server/src/controllers/zlang.controllers.go`

**Step-by-step:**

1. **HTTP Request Arrives**
   ```
   POST /api/zlang/compile
   Content-Type: application/json
   Body: {"code": "start\n  let x = 5\n  print(x)\nend", "stdin": ""}
   ```

2. **Read JSON Body**
   - `httpx.ReadJSONBody(r)` parses the request body
   - Extracts `code` and the optional `stdin`

3. **Validate Request**
   - `schema.ValidateZLangPayload(body)` checks:
     - Is `code` present?
     - Is `code` a string?
     - Is code non-empty?
   - Returns error response if invalid

4. **Execute Compiler**
   - `c.Service.Run(ctx, code, stdin)` compiles the program and runs it
   
5. **Service Layer** (`zlang.service.go`):
   - Creates temp directory: `/tmp/zlang-XXXXXX/`
   - Writes code to `/tmp/zlang-XXXXXX/input.z--`
   - Runs: `node [compiler-path] /tmp/zlang-XXXXXX/input.z-- /tmp/zlang-XXXXXX/output`
   - Waits for compiler to finish
   - Finds `lli` in system PATH
   - Runs: `lli /tmp/zlang-XXXXXX/output.ll`
   - Captures stdout (program output) and stderr (errors)
   - Cleans up temp files

6. **Handle Result**
   - If compile error: Return 400 with error details
   - If success: Return 200 with output

7. **HTTP Response**
   ```json
   {
     "success": true,
     "programOutput": "5\n",
     "time": 0.02
   }
   ```

### Judge0 Flow (Other Languages)

When the user writes Python/C++/Java code:

1. **HTTP Request**
   ```
   POST /api/judge0/compile
   {"source_code": "print('hello')", "language_id": 109}
   ```

2. **Proxy to Judge0**
   - Go server forwards request to Judge0 API
   - Judge0 runs the code in a sandbox
   - Returns result

---

## Data Transformations at Each Step

### Complete Z-- Example

**Input (Z--):**
```z--
start
  let n = 5
  let result = 1
  while n > 1 {
    result = result * n
    n = n - 1
  }
  print(result)
end
```

**After Lexer (Tokens):**
```
[START, LET, IDENT("n"), EQ, NUMBER("5"), NEWLINE,
 LET, IDENT("result"), EQ, NUMBER("1"), NEWLINE,
 WHILE, IDENT("n"), GT, NUMBER("1"), LBRACE, NEWLINE,
 IDENT("result"), EQ, IDENT("result"), ASTERISK, IDENT("n"), NEWLINE,
 IDENT("n"), EQ, IDENT("n"), MINUS, NUMBER("1"), NEWLINE,
 RBRACE, NEWLINE,
 PRINT, IDENT("result"), NEWLINE,
 END]
```

**After Parser (AST):**
```
ProgramNode [
  LetNode("n", NumberNode(5)),
  LetNode("result", NumberNode(1)),
  WhileNode(
    BinOpNode(VarNode("n"), GT, NumberNode(1)),
    [
      AssignmentNode("result", BinOpNode(VarNode("result"), ASTERISK, VarNode("n"))),
      AssignmentNode("n", BinOpNode(VarNode("n"), MINUS, NumberNode(1)))
    ]
  ),
  PrintNode(VarNode("result"))
]
```

**After C Generator (C Code):**
```c
// ... runtime library ...

double var_n = 0.0;
double var_result = 0.0;

int main(void) {
    var_n = 5.0;
    var_result = 1.0;
    while ((double)(var_n > 1.0)) {
        var_result = (var_result * var_n);
        var_n = (var_n - 1.0);
    }
    zmm_print_number(var_result);
    return 0;
}
```

**After LLVM Generator (LLVM IR):**
```llvm
; ... runtime declarations and library ...

@var.n = global double 0.000000
@var.result = global double 0.000000

define i32 @main() {
entry:
  store double 5.000000, double* @var.n
  store double 1.000000, double* @var.result
  br label %while_cond.0

while_cond.0:
  %n.3 = load double, double* @var.n
  %cmptmp.4 = fcmp ogt double %n.3, 1.000000
  %booltmp.5 = uitofp i1 %cmptmp.4 to double
  %boolcond.6 = fcmp une double %booltmp.5, 0.000000
  br i1 %boolcond.6, label %while_body.1, label %while_cont.2

while_body.1:
  %result.7 = load double, double* @var.result
  %n.8 = load double, double* @var.n
  %multmp.9 = fmul double %result.7, %n.8
  store double %multmp.9, double* @var.result
  %n.10 = load double, double* @var.n
  %subtmp.11 = fsub double %n.10, 1.000000
  store double %subtmp.11, double* @var.n
  br label %while_cond.0

while_cont.2:
  %result.12 = load double, double* @var.result
  call void @zmm.print_number(double %result.12)
  ret i32 0
}
```

**Final Output (after lli execution):**
```
120
```

---

## Glossary

Here are key terms explained in simple language:

**AST (Abstract Syntax Tree):** A tree data structure that represents the structure of your code. Each node is a part of the code (like an operation or variable).

**Bytecode:** A low-level, platform-independent code that can be executed by a virtual machine.

**C Compiler (gcc/clang):** A program that translates C code into machine code (executable files).

**Client:** The frontend application (browser-based) that users interact with.

**Compiler:** A program that translates code from one language to another. Z Studio has a custom compiler for Z--.

**Executor (lli):** A program that runs LLVM IR code directly without needing to compile to machine code first.

**Frontend:** The user-facing part of an application (in Z Studio, the React web app).

**Intermediate Representation (IR):** A middle-ground code format between high-level languages and machine code. LLVM IR is one such format.

**LLVM:** A collection of compiler tools and libraries. In Z Studio, we use LLVM for its IR format and interpreter (lli).

**Monaco Editor:** The code editor component that powers VS Code, providing syntax highlighting, autocomplete, etc.

**Parser:** The compiler stage that reads tokens and builds the syntax tree.

**Server:** The backend application (written in Go) that handles HTTP requests.

**Token:** A categorized piece of source code (e.g., a keyword, number, or operator).

**Virtual Machine (VM):** A software implementation of a computer system. LLVM's "virtual machine" is really just a way to represent code that any real machine can execute.

**WebAssembly:** A binary format for programs that browsers run at close to the speed of machine code.

**Web IDE:** A code editor that runs in the browser, like a simplified version of VS Code in your web browser.
