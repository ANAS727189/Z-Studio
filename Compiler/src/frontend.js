import Lexer from './lexer.js';
import { Parser } from './parser.js';
import { Analyzer } from './analyzer.js';
import { underline } from './range.js';

/**
 * Checks a program and, if it has no mistakes, hands it to generate(ast, analysis).
 * Every backend goes through here, so they all report the same diagnostics.
 *
 * Returns { ast, diagnostics, output }. ast is null when the program does not parse, and
 * output is what generate returned, or null.
 */
export function compileWith(source, generate) {
  const lines = source.split('\n');
  const withRanges = diagnostics => diagnostics.map(({ line, column, message }) => (
    { line, column, message, ...underline(lines[line - 1] ?? '', column) }
  ));
  const result = { ast: null, diagnostics: [], output: null };
  try {
    const parser = new Parser(new Lexer(source));
    const ast = parser.program();
    result.diagnostics = withRanges(parser.diagnostics);
    if (result.diagnostics.length > 0) return result;
    result.ast = ast;

    const analysis = new Analyzer().analyze(ast);
    result.diagnostics = withRanges(analysis.diagnostics);
    if (result.diagnostics.length > 0) return result;

    result.output = generate(ast, analysis);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    result.diagnostics = withRanges([{ line: 1, column: 1, message: 'The program is too deeply nested' }]);
  }
  return result;
}
