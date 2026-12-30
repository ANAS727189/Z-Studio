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
    tokens.push({
      type: Token.getTokenTypeName(token.tokenKind),
      text: token.tokenText,
      line: token.line,
      column: token.column
    });
  }
}

/**
 * Runs the whole pipeline on a program. Uses no Node APIs, so it works in the
 * browser too, and never throws for a bad program.
 *
 * Returns { tokens, ast, ir, c, diagnostics }. Later stages are null when an
 * earlier one failed. Diagnostics are { line, column, message, startColumn, endColumn },
 * 1-based: column is where the problem is, the other two are what to underline.
 */
export function compile(source) {
  const lines = source.split('\n');
  const withRanges = diagnostics => diagnostics.map(({ line, column, message }) => (
    { line, column, message, ...underline(lines[line - 1] ?? '', column) }
  ));
  const result = { tokens: [], ast: null, ir: null, c: null, diagnostics: [] };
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

    const c = new CodeGenerator(analysis);
    c.visit(ast);
    result.c = c.generate();

    const llvm = new LLVMGenerator(analysis);
    llvm.visit(ast);
    result.ir = llvm.generate();
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    result.diagnostics = withRanges([{ line: 1, column: 1, message: 'The program is too deeply nested' }]);
  }
  return result;
}
