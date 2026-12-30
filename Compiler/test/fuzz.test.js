import { compile } from '../src/compile.js';
import { compileToWasm } from '../src/wasm.js';
import { LLI, run, runInBrowser } from './helpers.js';
import { randomProgram } from './random-program.js';

// LLVM prints nan as -nan depending on how it optimised the program. See docs/architecture.md.
const ignoreNanSign = result => ({ ...result, stderr: result.stderr.replace('index -nan', 'index nan') });

describe.skipIf(!LLI)('random programs behave the same as with LLVM', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
  const programs = seeds.map(seed => ({ seed, ...randomProgram(seed) })).filter(p => compile(p.source).diagnostics.length === 0);

  test('most of them compile', () => expect(programs.length).toBeGreaterThan(30));

  test.each(programs)('seed $seed', ({ source, stdin }) => {
    expect(runInBrowser(source, stdin)).toEqual(ignoreNanSign(run(source, { stdin })));
  });
});

test('random tokens give the same diagnostics as compile(), and valid modules', () => {
  const tokens = [
    'let', 'print', 'input', 'if', 'else', 'while', 'for', 'break', 'continue', 'fun', 'arg', 'return', 'true', 'x', 'y', 'f',
    '5', '0.5', '"s"', '(', ')', '{', '}', '[', ']', ',', '=', '+', '-', '*', '/', '%', '==', '!=', '<', '&&', '||', '!', '++',
    '--', '+=', '&', '^', ';', '\n', '\n', '@', '\nlet x = 1\n', '\nlet y = ["a"]\n', '\nprint(x)\n', '\nfun f {\nreturn x\n}\n'
  ];
  let state = 1;
  const below = n => {
    state = state * 48271 % 2147483647;
    return state % n;
  };
  let valid = 0;
  for (let i = 0; i < 8000; i++) {
    const source = `start\n${Array.from({ length: below(14) }, () => tokens[below(tokens.length)]).join(' ')}\nend`;
    const { wasm, diagnostics } = compileToWasm(source);
    expect(diagnostics, source).toEqual(compile(source).diagnostics);
    expect(wasm === null || WebAssembly.validate(wasm), source).toBe(true);
    if (wasm) valid++;
  }
  expect(valid).toBeGreaterThan(200);
});
