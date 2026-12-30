import Lexer from './lexer.js';
import { Token, TokenType } from './token.js';
import { compileWith } from './frontend.js';
import { CodeGenerator } from './visitor.js';
import { LLVMGenerator } from './llvm.js';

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
  const { ast, diagnostics, output } = compileWith(source, (tree, analysis) => {
    const generate = generator => {
      generator.visit(tree);
      return generator.output();
    };
    return { c: generate(new CodeGenerator(analysis)), ir: generate(new LLVMGenerator(analysis)) };
  });
  return {
    tokens: tokenize(source), ast, diagnostics,
    ir: output?.ir.code ?? null, irLines: output?.ir.ranges ?? null, irRuntime: output?.ir.runtime ?? null,
    c: output?.c.code ?? null, cLines: output?.c.ranges ?? null, cRuntime: output?.c.runtime ?? null
  };
}
