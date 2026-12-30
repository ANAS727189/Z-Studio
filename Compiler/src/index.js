import fs from 'fs';
import { compile } from './compile.js';

function fail(message) {
  console.error(message);
  process.exit(1);
}

// Usage: node src/index.js <input.z--> <output path without extension>
if (process.argv.length !== 4) {
  fail('Error: Compiler needs input and output file paths as arguments.');
}

const [, , input, output] = process.argv;
try {
  const { diagnostics, c, ir } = compile(fs.readFileSync(input, 'utf8'));
  if (diagnostics.length > 0) {
    fail(diagnostics.map(d => `Error at line ${d.line}, column ${d.column}: ${d.message}`).join('\n'));
  }
  fs.writeFileSync(`${output}.c`, `${c}\n`);
  console.log(`C code generated to ${output}.c`);
  fs.writeFileSync(`${output}.ll`, ir);
  console.log(`LLVM IR code written to ${output}.ll`);
} catch (error) {
  fail(`Internal compiler error: ${error.message}`);
}
