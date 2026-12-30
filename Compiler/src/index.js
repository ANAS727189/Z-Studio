import fs from 'fs';
import Lexer from './lexer.js';
import { Parser } from './parser.js';
import { Analyzer } from './analyzer.js';
import { Emitter } from './emit.js';
import { CodeGenerator } from './visitor.js';
import { LLVMGenerator } from './llvm.js';

function fail(lines) {
  console.error([].concat(lines).join('\n'));
  process.exit(1);
}

function compile(source, outputBase) {
  const parser = new Parser(new Lexer(source));
  const ast = parser.program();
  if (parser.errors.length > 0) fail(parser.errors);
  if (!ast) fail('Failed to parse the program.');

  const analysis = new Analyzer().analyze(ast);
  if (analysis.errors.length > 0) fail(analysis.errors);

  const c = new CodeGenerator(analysis);
  c.visit(ast);
  const emitter = new Emitter(`${outputBase}.c`);
  emitter.header = c.header.join('\n');
  emitter.code = c.code.join('\n');

  const llvm = new LLVMGenerator(analysis);
  llvm.visit(ast);
  const ir = llvm.generate();

  emitter.writeFile();
  console.log(`C code generated to ${outputBase}.c`);
  fs.writeFileSync(`${outputBase}.ll`, ir);
  console.log(`LLVM IR code written to ${outputBase}.ll`);
}

// Usage: node src/index.js <input.z--> <output path without extension>
if (process.argv.length !== 4) {
  fail('Error: Compiler needs input and output file paths as arguments.');
}
try {
  compile(fs.readFileSync(process.argv[2], 'utf8'), process.argv[3]);
} catch (error) {
  if (error instanceof RangeError) fail('Error at line 1, column 1: The program is too deeply nested');
  fail(`Internal compiler error: ${error.message}`);
}
