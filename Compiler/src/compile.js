import Lexer from './lexer.js';
import { Token, TokenType } from './token.js';
import { Parser } from './parser.js';
import { Analyzer } from './analyzer.js';
import { CodeGenerator } from './visitor.js';
import { LLVMGenerator } from './llvm.js';
import { underline } from './range.js';

function tokenize(source) {
  const lexer = new Lexer(source);
  const tokens = [];
  for (;;) {
    const token = lexer.getToken();
    if (token.tokenKind === TokenType.EOF) return tokens;
    const { line, column, endLine, endColumn } = token;
    const entry = { type: Token.getTokenTypeName(token.tokenKind), text: token.tokenText, line, column };
    // Hidden, like range on nodes.
    Object.defineProperty(entry, 'range', { value: { line, column, endLine, endColumn } });
    tokens.push(entry);
  }
}

/**
 * Runs the whole pipeline on a program. Uses no Node APIs, so it works in the
 * browser too, and never throws for a bad program.
 *
 * Returns { tokens, ast, ir, c, diagnostics } plus where the output came from:
 * irLines and cLines have one source range (or null) per line of ir and c, and
 * irRuntime and cRuntime say which of those lines are the runtime library.
 * Later stages are null when an earlier one failed. Diagnostics are
 * { line, column, message, startColumn, endColumn }, 1-based: column is where the
 * problem is, the other two are what to underline.
 */
export function compile(source) {
  const lines = source.split('\n');
  const withRanges = diagnostics => diagnostics.map(({ line, column, message }) => (
    { line, column, message, ...underline(lines[line - 1] ?? '', column) }
  ));
  const result = {
    tokens: [], ast: null, diagnostics: [],
    ir: null, irLines: null, irRuntime: null,
    c: null, cLines: null, cRuntime: null
  };
  try {
    result.tokens = tokenize(source);

    const parser = new Parser(new Lexer(source));
    const ast = parser.program();
    result.diagnostics = withRanges(parser.diagnostics);
    if (result.diagnostics.length > 0) return result;
    result.ast = ast;

    const analysis = new Analyzer().analyze(ast);
    result.diagnostics = withRanges(analysis.diagnostics);
    if (result.diagnostics.length > 0) return result;

    const generate = generator => {
      generator.visit(ast);
      return generator.output();
    };
    const c = generate(new CodeGenerator(analysis));
    const ir = generate(new LLVMGenerator(analysis));
    Object.assign(result, {
      c: c.code, cLines: c.ranges, cRuntime: c.runtime,
      ir: ir.code, irLines: ir.ranges, irRuntime: ir.runtime
    });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    result.diagnostics = withRanges([{ line: 1, column: 1, message: 'The program is too deeply nested' }]);
  }
  return result;
}
