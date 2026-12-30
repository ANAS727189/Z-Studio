import { TokenType, Token } from "./token.js";
import * as ast from "./ast.js";

const COMPOUND_OPS = {
  [TokenType.PLUSEQ]: TokenType.PLUS,
  [TokenType.MINUSEQ]: TokenType.MINUS,
  [TokenType.ASTERISKEQ]: TokenType.ASTERISK,
  [TokenType.SLASHEQ]: TokenType.SLASH,
  [TokenType.MODEQ]: TokenType.MOD,
};

// Remembers where a node came from. Hidden so printing or comparing trees stays clean.
function locate(node, token) {
  if (node && token && !node.loc) {
    Object.defineProperty(node, "loc", { value: { line: token.line, column: token.column } });
  }
  return node;
}

// What a node covers, end exclusive. Unlike loc, this never decides where an error is shown.
// Hidden for the same reason.
function setRange(node, range) {
  if (node && !node.range) Object.defineProperty(node, "range", { value: range });
  return node;
}

// The pieces of a block statement that output lines can point at, instead of all of it:
// head is "while x > 0", tail is the closing brace, and so on.
function setParts(node, parts) {
  Object.defineProperty(node, "parts", { value: parts });
  return node;
}

const between = (first, last) => ({
  line: first.line, column: first.column, endLine: last.endLine, endColumn: last.endColumn,
});

class Parser {
  constructor(lexer) {
    this.currToken = null; // Current token
    this.peekToken = null; // Next token
    this.lastToken = null; // Last token consumed that was not a newline
    this.lexer = lexer; // Lexer instance
    this.errors = [];
    this.diagnostics = []; // the same errors as { line, column, message }
    this.symbols = new Set();
    this.functions = new Set();
    this.last_pos = [1, 0]; // [line, column]
    this.nextToken(); //for curr token
    this.nextToken(); // for peek token
  }
  reportError(message, token = null, suggestion = null) {
    const [line, column] =
      token && token.tokenKind !== TokenType.EOF
        ? [token.line, token.column]
        : this.last_pos;
    const error = `Parsing error at line ${line}, column ${column}: ${message}${
      suggestion ? ` [Suggestion: ${suggestion}]` : ""
    }`;
    const diagnostic = { line, column, message: suggestion ? `${message}. ${suggestion}` : message };
    const last = this.lastError;
    if (last && last.line === line) {
      // Same spot: the later message is the more specific one. Same line: fallout from the first.
      if (last.column === column) {
        this.errors[this.errors.length - 1] = error;
        this.diagnostics[this.diagnostics.length - 1] = diagnostic;
      }
      return;
    }
    this.lastError = { line, column };
    this.errors.push(error);
    this.diagnostics.push(diagnostic);
  }

  // The operator token behind "+=" and friends, or null when the current token is not one.
  compoundOperator() {
    const op = COMPOUND_OPS[this.currToken?.tokenKind];
    if (op === undefined) return null;
    const { tokenText, line, column } = this.currToken;
    return new Token(tokenText[0], op, line, column);
  }

  // return true if the current token matches the given token kind
  checkToken(tokenKind) {
    return this.currToken && tokenKind === this.currToken.tokenKind;
  }

  //Return true if the next token matches the given token kind
  checkPeek(tokenKind) {
    return this.peekToken && tokenKind === this.peekToken.tokenKind;
  }

  nl() {
    while (this.checkToken(TokenType.NEWLINE)) {
      this.nextToken();
    }
  }

  match(tokenKind) {
    if (!this.checkToken(tokenKind)) {
      const wantName = Token.getTokenTypeName(tokenKind);
      const gotName = this.currToken
        ? Token.getTokenTypeName(this.currToken.tokenKind)
        : "EOF";
      this.reportError(`Expected ${wantName}, got ${gotName}`, this.currToken);

      return false;
    }
    this.nextToken();
    return true;
  }

  // The source from a token up to where the parser is now.
  since(token) {
    return between(token, this.lastToken || token);
  }

  span(node, token) {
    return setRange(node, this.since(token));
  }

  nextToken() {
    if (this.currToken && this.currToken.tokenKind !== TokenType.NEWLINE) this.lastToken = this.currToken;
    this.currToken = this.peekToken;
    this.peekToken = this.lexer.getToken();
    if (this.currToken && this.currToken.tokenKind !== TokenType.EOF) {
      this.last_pos = [this.currToken.line, this.currToken.column];
    }
  }

  recover() {
    if (this.currToken) this.nextToken();
    while (
      this.currToken &&
      ![
        TokenType.NEWLINE,
        TokenType.EOF,
        TokenType.END,
        TokenType.LET,
        TokenType.PRINT,
        TokenType.INPUT,
        TokenType.IF,
        TokenType.WHILE,
        TokenType.FOR,
        TokenType.BREAK,
        TokenType.CONTINUE,
        TokenType.FUN,
        TokenType.RETURN,
        TokenType.RBRACE,
        TokenType.ELSE,
      ].includes(this.currToken.tokenKind)
    ) {
      this.nextToken();
    }
  }
  program() {
    const tree = this.parseProgram();
    // Bad characters make the parser errors around them meaningless, so report those alone.
    if (this.lexer.errors.length > 0) {
      this.errors = [...this.lexer.errors];
      this.diagnostics = [...this.lexer.diagnostics];
    }
    return tree;
  }

  parseProgram() {
    const start = this.currToken;
    if (!this.match(TokenType.START)) {
      this.reportError(
        "Program must begin with start keyword.",
        this.currToken
      );
      return null;
    }
    this.nl();
    const statements = [];
    while (
      !this.checkToken(TokenType.END) &&
      this.currToken.tokenKind !== TokenType.EOF
    ) {
      const stmt = this.statement();
      if (stmt) statements.push(stmt);
      this.nl();
    }
    if (!this.match(TokenType.END)) {
      this.reportError("Program must end with end keyword.", this.currToken);
      return null;
    }
    const end = this.lastToken;
    this.nl();
    if (!this.checkToken(TokenType.EOF)) {
      this.reportError("Unexpected code after end", this.currToken, "Move it before end");
    }
    const program = setRange(new ast.ProgramNode(statements), between(start, end));
    return setParts(program, { head: between(start, start), tail: between(end, end) });
  }

  statement() {
    const token = this.currToken;
    return this.span(locate(this.parseStatement(), token), token);
  }

  parseStatement() {
    const start = this.currToken;
    if (this.checkToken(TokenType.ERROR)) {
      this.nextToken();
      return null;
    }
    if (this.checkToken(TokenType.NEWLINE)) {
      this.nextToken();
      return null;
    }

    if (this.checkToken(TokenType.IDENT) && this.checkPeek(TokenType.EQ)) {
      const name = this.currToken.tokenText;
      this.nextToken(); // Consume IDENT
      this.nextToken(); // Consume EQ
      const expr = this.expression();
      if (!expr) return null;
      return new ast.AssignmentNode(name, expr);
    }

    if (
      this.checkToken(TokenType.PLUSPLUS) ||
      this.checkToken(TokenType.MINUSMINUS) ||
      this.checkToken(TokenType.IDENT) ||
      this.checkToken(TokenType.NOT) ||
      this.checkToken(TokenType.MINUS) ||
      this.checkToken(TokenType.LPAREN) ||
      this.checkToken(TokenType.NUMBER) ||
      this.checkToken(TokenType.STRING) ||
      this.checkToken(TokenType.BOOLEAN)
    ) {
      const target = this.expression();
      if (!target) return null;
      const op = this.compoundOperator();
      const isElement = target instanceof ast.ArrayAccessNode;
      if (op || (isElement && this.checkToken(TokenType.EQ))) {
        if (!isElement && !(target instanceof ast.VarNode)) {
          this.reportError(`${op.tokenText}= needs a variable on its left`, this.currToken, "Assign to a variable or array element");
          this.recover();
          return null;
        }
        this.nextToken();
        const expr = this.expression();
        if (!expr) return null;
        if (isElement) {
          return setParts(new ast.ArrayAssignmentNode(target.name, target.index, expr, op), { target: target.range });
        }
        return new ast.AssignmentNode(target.name, this.span(new ast.BinOpNode(target, op, expr), start));
      }
      return new ast.ExpressionStatementNode(target);
    }


if (this.checkToken(TokenType.LET)) {
  this.nextToken();
  const var_name = this.currToken ? this.currToken.tokenText : "";
  this.symbols.add(var_name);
  if (!this.match(TokenType.IDENT)) return null;
  if (this.checkToken(TokenType.EQ)) {
    this.nextToken();
    const expr = this.expression();
    if (!expr) return null;
    return new ast.LetNode(var_name, expr);
  } else {
    return new ast.LetNode(var_name, null);
  }
}
    if (this.checkToken(TokenType.PRINT)) {
      this.nextToken();

      const expr = this.expression();
      if (!expr) return null;
      const isString = expr instanceof ast.StringNode;
      return new ast.PrintNode(expr, isString);
    }
    if (this.checkToken(TokenType.INPUT)) {
      this.nextToken();
      if (!this.checkToken(TokenType.LPAREN)) {
        this.reportError(
          "Expected LPAREN in input statement - input requires parentheses",
          this.currToken,
          "Add '(' after input"
        );
        this.recover();
        return null;
      }
      this.nextToken();
      if (!this.checkToken(TokenType.IDENT)) {
        this.reportError(
          "Expected identifier in input statement",
          this.currToken,
          "Add a valid variable name"
        );
        this.recover();
        return null;
      }
      const name = this.currToken.tokenText;
      this.nextToken();
      if (!this.checkToken(TokenType.RPAREN)) {
        this.reportError(
          "Input statement requires parentheses",
          this.currToken,
          "Add ')' after identifier"
        );
        this.recover();
        return null;
      }
      this.nextToken();
      return new ast.InputNode(name);
    }
    if (this.checkToken(TokenType.IF)) {
      this.nextToken();
      const condition = this.expression();
      if (!condition) {
        this.recover();
        return null;
      }
      const head = this.since(start);
      if (!this.match(TokenType.LBRACE)) return null;
      this.nl();
      const then_block = [];
      while (!this.checkToken(TokenType.RBRACE)) {
        if (this.checkToken(TokenType.EOF)) {
          this.reportError("EOF before }", null, "Close IF block with }");
          return null;
        }
        const stmt = this.statement();
        if (stmt) then_block.push(stmt);
        this.nl();
      }
      this.match(TokenType.RBRACE);
      let else_block = null;
      let otherwise = null;
      this.nl(); // else may start on its own line
      if (this.checkToken(TokenType.ELSE)) {
        otherwise = between(this.currToken, this.currToken);
        this.nextToken();
        if (this.checkToken(TokenType.IF)) {
          const elseIfNode = this.statement();
          return setParts(new ast.IfNode(condition, then_block, elseIfNode ? [elseIfNode] : []), {
            head, otherwise, tail: this.since(this.lastToken),
          });
        }
        if (!this.match(TokenType.LBRACE)) return null;
        this.nl();
        else_block = [];
        while (!this.checkToken(TokenType.RBRACE)) {
          if (this.checkToken(TokenType.EOF)) {
            this.reportError("EOF before }", null, "Close ELSE block with }");
            return null;
          }
          const stmt = this.statement();
          if (stmt) else_block.push(stmt);
          this.nl();
        }
        this.match(TokenType.RBRACE);
      }
      return setParts(new ast.IfNode(condition, then_block, else_block), {
        head, otherwise, tail: this.since(this.lastToken),
      });
    }
    if (this.checkToken(TokenType.WHILE)) {
      this.nextToken();
      const condition = this.expression();
      if (!condition) {
        this.recover();
        return null;
      }
      const head = this.since(start);
      if (!this.match(TokenType.LBRACE)) return null;
      this.nl();
      const body = [];
      while (!this.checkToken(TokenType.RBRACE)) {
        if (this.checkToken(TokenType.EOF)) {
          this.reportError("EOF before }", null, "Close WHILE block with }");
          return null;
        }
        const stmt = this.statement();
        if (stmt) body.push(stmt);
        this.nl();
      }
      this.match(TokenType.RBRACE);
      return setParts(new ast.WhileNode(condition, body), { head, tail: this.since(this.lastToken) });
    }

if (this.checkToken(TokenType.FOR)) {
  this.nextToken();
  // Parse init as either "let var = expr" or "var = expr"
  let init;
  const initStart = this.currToken;
  if (this.checkToken(TokenType.LET)) {
    this.nextToken();
    const varName = this.currToken ? this.currToken.tokenText : "";
    this.symbols.add(varName);
    if (!this.match(TokenType.IDENT)) return null;
    if (!this.match(TokenType.EQ)) return null;
    const expr = this.expression();
    if (!expr) return null;
    init = new ast.LetNode(varName, expr);
  } else if (this.checkToken(TokenType.IDENT)) {
    const varName = this.currToken.tokenText;
    this.nextToken();
    if (!this.match(TokenType.EQ)) return null;
    const expr = this.expression();
    if (!expr) return null;
    init = new ast.AssignmentNode(varName, expr);
  } else {
    this.reportError("Expected variable declaration or assignment in for loop", this.currToken);
    return null;
  }
  
  this.span(init, initStart);

  if (!this.match(TokenType.COMMA)) return null;
  const condition = this.expression();
  if (!condition) return null;
  if (!this.match(TokenType.COMMA)) return null;
  
  // Parse increment as assignment or postfix operation
  let increment;
  const stepStart = this.currToken;
  if (this.checkToken(TokenType.IDENT)) {
    const varName = this.currToken.tokenText;
    this.nextToken();
    const counter = this.span(new ast.VarNode(varName), stepStart);
    if (this.checkToken(TokenType.EQ)) {
      this.nextToken();
      const expr = this.expression();
      if (!expr) return null;
      increment = new ast.AssignmentNode(varName, expr);
    } else if (this.checkToken(TokenType.PLUSPLUS) || this.checkToken(TokenType.MINUSMINUS)) {
      const opToken = this.currToken;
      this.nextToken();
      increment = new ast.PostfixOpNode(opToken, counter);
    } else if (this.compoundOperator()) {
      const op = this.compoundOperator();
      this.nextToken();
      const expr = this.expression();
      if (!expr) return null;
      increment = new ast.AssignmentNode(varName, this.span(new ast.BinOpNode(counter, op, expr), stepStart));
    } else {
      this.reportError("Expected assignment or increment/decrement in for loop", this.currToken);
      return null;
    }
  } else {
    this.reportError("Expected variable in for loop increment", this.currToken);
    return null;
  }
  
  this.span(increment, stepStart);
  const head = this.since(start);

  if (!this.match(TokenType.LBRACE)) return null;
  this.nl();
  const body = [];
  while (!this.checkToken(TokenType.RBRACE)) {
    if (this.checkToken(TokenType.EOF)) {
      this.reportError("EOF before }", null, "Close FOR block with }");
      return null;
    }
    const stmt = this.statement();
    if (stmt) body.push(stmt);
    this.nl();
  }
  this.match(TokenType.RBRACE);
  return setParts(new ast.ForNode(init, condition, increment, body), { head, tail: this.since(this.lastToken) });
}
    if (this.checkToken(TokenType.BREAK)) {
      this.nextToken();
      return new ast.BreakNode();
    }
    if (this.checkToken(TokenType.CONTINUE)) {
      this.nextToken();
      return new ast.ContinueNode();
    }
    if (this.checkToken(TokenType.FUN)) {
      this.nextToken();
      const name = this.currToken ? this.currToken.tokenText : "";
      this.functions.add(name);
      if (!this.match(TokenType.IDENT)) {
        this.reportError(
          "Expected function name",
          this.currToken,
          "Use a valid identifier"
        );
        this.recover();
        return null;
      }
      const head = this.since(start);
      if (!this.match(TokenType.LBRACE)) {
        this.reportError(
          "Expected { after function name",
          this.currToken,
          "Open function with {"
        );
        this.recover();
        return null;
      }
      this.nl();
      const params = [];
      const paramRanges = [];
      if (this.checkToken(TokenType.ARG)) {
        this.nextToken();
        if (!this.match(TokenType.EQ)) {
          this.reportError(
            "Expected = after arg",
            this.currToken,
            "Add = before (params)"
          );
          this.recover();
          return null;
        }
        if (!this.match(TokenType.LPAREN)) {
          this.reportError(
            "Expected ( for parameters",
            this.currToken,
            "Add ( before parameter list"
          );
          this.recover();
          return null;
        }
        if (!this.checkToken(TokenType.RPAREN)) {
          do {
            if (!this.checkToken(TokenType.IDENT)) {
              this.reportError(
                "Expected parameter name",
                this.currToken,
                "Use a valid identifier"
              );
              this.recover();
              return null;
            }
            const param = this.currToken.tokenText;
            this.symbols.add(param);
            params.push(param);
            paramRanges.push(between(this.currToken, this.currToken));
            this.nextToken();
            if (this.checkToken(TokenType.COMMA)) {
              this.nextToken();
            } else {
              break;
            }
          } while (true);
        }
        if (!this.match(TokenType.RPAREN)) {
          this.reportError(
            "Expected ) after parameters",
            this.currToken,
            "Close parameter list with )"
          );
          this.recover();
          return null;
        }
      }
      this.nl();
      const body = [];
      while (
        !this.checkToken(TokenType.RBRACE) &&
        !this.checkToken(TokenType.EOF)
      ) {
        const stmt = this.statement();
        if (stmt) body.push(stmt);
        this.nl();
      }
      if (!this.match(TokenType.RBRACE)) {
        this.reportError(
          "Expected } to close function",
          this.currToken,
          "Close function block with }"
        );
        this.recover();
        return null;
      }
      return setParts(new ast.FunctionNode(name, params, body), {
        head, params: paramRanges, tail: this.since(this.lastToken),
      });
    }
    if (this.checkToken(TokenType.RETURN)) {
      return this.return_statement();
    }
    this.reportError(
      `Invalid statement at ${
        this.currToken ? this.currToken.tokenText : "None"
      }`,
      this.currToken,
      "Check for valid keywords (e.g., let, print, if)"
    );
    this.recover();
    return null;
  }

  return_statement() {
    if (!this.match(TokenType.RETURN)) return null;
    if (
      this.checkToken(TokenType.NEWLINE) ||
      this.checkToken(TokenType.RBRACE) ||
      this.checkToken(TokenType.EOF)
    ) {
      return new ast.ReturnNode(new ast.NumberNode(0));
    }

    const expr = this.expression();
    if (!expr) {
      this.reportError(
        "Expected expression after return",
        this.currToken,
        "Provide a valid expression"
      );
      return new ast.ReturnNode(new ast.NumberNode(0)); // Return default instead of null
    }

    return new ast.ReturnNode(expr);
  }
  isComparisonOperator() {
    return [
      TokenType.EQEQ,
      TokenType.NOTEQ,
      TokenType.LT,
      TokenType.GT,
      TokenType.LTEQ,
      TokenType.GTEQ,
    ].includes(this.currToken?.tokenKind);
  }
  comparison() {
    const start = this.currToken;
    let left = this.additive();
    if (!left) return null;
    while (this.isComparisonOperator()) {
      const op = this.currToken;
      this.nextToken();
      const right = this.additive();
      if (!right) return null;
      left = this.span(new ast.BinOpNode(left, op, right), start);
    }
    return left;
  }

  expression() {
    return this.logicalOr();
  }

  logicalOr() {
    const start = this.currToken;
    let node = this.logicalAnd();
    if (!node) return null;
    while (this.checkToken(TokenType.OR)) {
      const op = this.currToken;
      this.nextToken();
      const right = this.logicalAnd();
      if (!right) return null;
      node = this.span(new ast.BinOpNode(node, op, right), start);
    }
    return node;
  }

  logicalAnd() {
    const start = this.currToken;
    let node = this.bitwiseOr();
    if (!node) return null;
    while (this.checkToken(TokenType.AND)) {
      const op = this.currToken;
      this.nextToken();
      const right = this.bitwiseOr();
      if (!right) return null;
      node = this.span(new ast.BinOpNode(node, op, right), start);
    }
    return node;
  }

  bitwiseOr() {
    const start = this.currToken;
    let node = this.bitwiseXor();
    if (!node) return null;
    while (this.checkToken(TokenType.BITOR)) {
      const op = this.currToken;
      this.nextToken();
      const right = this.bitwiseXor();
      if (!right) return null;
      node = this.span(new ast.BinOpNode(node, op, right), start);
    }
    return node;
  }

  bitwiseXor() {
    const start = this.currToken;
    let node = this.bitwiseAnd();
    if (!node) return null;
    while (this.checkToken(TokenType.BITXOR)) {
      const op = this.currToken;
      this.nextToken();
      const right = this.bitwiseAnd();
      if (!right) return null;
      node = this.span(new ast.BinOpNode(node, op, right), start);
    }
    return node;
  }

  bitwiseAnd() {
    const start = this.currToken;
    let node = this.comparison();
    if (!node) return null;
    while (this.checkToken(TokenType.BITAND)) {
      const op = this.currToken;
      this.nextToken();
      const right = this.comparison();
      if (!right) return null;
      node = this.span(new ast.BinOpNode(node, op, right), start);
    }
    return node;
  }

  additive() {
    const start = this.currToken;
    let node = this.term();
    if (!node) return null;
    while (
      this.checkToken(TokenType.PLUS) ||
      this.checkToken(TokenType.MINUS)
    ) {
      const op = this.currToken;
      this.nextToken();
      const term = this.term();
      if (!term) return null;
      node = this.span(new ast.BinOpNode(node, op, term), start);
    }
    return node;
  }

  term() {
    const start = this.currToken;
    let node = this.unary();
    if (!node) return null;
    while (
      this.checkToken(TokenType.ASTERISK) ||
      this.checkToken(TokenType.SLASH) ||
      this.checkToken(TokenType.MOD)
    ) {
      const op = this.currToken;
      this.nextToken();
      const unary = this.unary();
      if (!unary) return null;
      node = this.span(new ast.BinOpNode(node, op, unary), start);
    }
    return node;
  }

  unary() {
    if (
      this.checkToken(TokenType.PLUSPLUS) ||
      this.checkToken(TokenType.MINUSMINUS)
    ) {
      const opToken = this.currToken;
      this.nextToken(); // consume ++ or --
      const inner = this.unary(); // allow chaining: ++(++x)
      return inner ? this.span(new ast.PrefixOpNode(opToken, inner), opToken) : null;
    }
    // next: unary + - and !
    if (
      this.checkToken(TokenType.PLUS) ||
      this.checkToken(TokenType.MINUS) ||
      this.checkToken(TokenType.NOT)
    ) {
      const opToken = this.currToken;
      this.nextToken();
      const operand = this.unary();
      return operand ? this.span(new ast.UnaryOpNode(opToken, operand), opToken) : null;
    }
    // fallback to numbers/idents/paren
    return this.primary();
  }
  primary() {
    const token = this.currToken;
    return locate(this.parsePrimary(), token);
  }
  parsePrimary() {
    const start = this.currToken;
    let node = null;
    if (this.checkToken(TokenType.ERROR)) {
      this.nextToken();
      return null;
    }
    if (this.checkToken(TokenType.NUMBER)) {
      node = new ast.NumberNode(this.currToken.tokenText);
      this.nextToken();
    } else if (this.checkToken(TokenType.STRING)) {
      node = new ast.StringNode(this.currToken.tokenText);
      this.nextToken();
    } else if (this.checkToken(TokenType.BOOLEAN)) {
      node = new ast.BooleanNode(this.currToken.tokenText);
      this.nextToken();
    } else if (this.checkToken(TokenType.IDENT)) {
      const name = this.currToken.tokenText;
      this.nextToken();
      if (this.checkToken(TokenType.LPAREN)) {
        this.nextToken(); // Consume LPAREN
        const args = [];
        if (!this.checkToken(TokenType.RPAREN)) {
          do {
            const arg = this.expression();
            if (!arg) {
              this.reportError(
                "Expected argument expression",
                this.currToken,
                "Provide a valid expression"
              );
              this.recover();
              return null;
            }
            args.push(arg);
            // Fixed: Check for comma and consume it properly
            if (this.checkToken(TokenType.COMMA)) {
              this.nextToken();
            } else {
              break;
            }
          } while (true);
        }
        if (!this.match(TokenType.RPAREN)) {
          this.reportError(
            "Expected ) after arguments",
            this.currToken,
            "Close argument list with )"
          );
          this.recover();
          return null;
        }
        // Don't check if function exists here - let code generator handle it
        node = new ast.CallNode(name, args);
      } else if (this.checkToken(TokenType.LBRACKET)) {
        this.nextToken();
        const index = this.expression();
        if (!index) return null;
        if (!this.match(TokenType.RBRACKET)) {
          this.reportError(
            "Expected ] after array index",
            this.currToken,
            "Close array access with ]"
          );
          return null;
        }
        node = new ast.ArrayAccessNode(name, index);
      } else {
        node = new ast.VarNode(name);
      }
    } else if (this.checkToken(TokenType.LBRACKET)) {
      this.nextToken();
      const elements = [];
      if (!this.checkToken(TokenType.RBRACKET)) {
        do {
          const element = this.expression();
          if (!element) {
            this.reportError(
              "Expected array element expression",
              this.currToken,
              "Use numbers, variables, or expressions inside arrays"
            );
            return null;
          }
          elements.push(element);
          if (this.checkToken(TokenType.COMMA)) {
            this.nextToken();
          } else {
            break;
          }
        } while (true);
      }
      if (!this.match(TokenType.RBRACKET)) {
        this.reportError(
          "Expected ] after array literal",
          this.currToken,
          "Close array literal with ]"
        );
        return null;
      }
      node = new ast.ArrayLiteralNode(elements);
    } else if (this.checkToken(TokenType.LPAREN)) {
      this.nextToken();
      node = this.expression();
      if (!node) return null;
      if (!this.match(TokenType.RPAREN)) {
        this.reportError(
          "Expected ) after expression",
          this.currToken,
          "Close expression with )"
        );
        return null;
      }
    } else {
      this.reportError(
        `Unexpected token ${this.currToken?.tokenText || "None"}`,
        this.currToken,
        "Expected number, string, boolean, or identifier"
      );
      this.nextToken();
      return null;
    }
    this.span(locate(node, start), start);
    // Postfix operators
    while (
      this.checkToken(TokenType.PLUSPLUS) ||
      this.checkToken(TokenType.MINUSMINUS)
    ) {
      const opToken = this.currToken;
      this.nextToken();
      node = this.span(new ast.PostfixOpNode(opToken, node), start);
    }
    return node;
  }
}
export { Parser };
