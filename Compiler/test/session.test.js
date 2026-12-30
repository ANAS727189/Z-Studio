import { compileToWasm } from '../src/wasm.js';
import { createSession, runWasm } from '../src/wasm-runtime.js';
import { createOutputStream, MAX_OUTPUT } from '../../client/src/utils/outputStream.ts';
import { randomProgram } from './random-program.js';
import { LLI, run, runInBrowser, wrap } from './helpers.js';

// Runs a program that is given its input a line at a time. Returns what each step printed.
function converse(source, stdin, lines) {
  const { wasm } = compileToWasm(source);
  let shown = '';
  const session = createSession(wasm, { stdin, write: text => { shown += text; } });
  const steps = [];
  const step = line => {
    shown = '';
    const result = session.run(line);
    steps.push({ shown, ...result });
    return result.needsInput;
  };
  let isWaiting = step();
  for (const line of lines) {
    if (!isWaiting) break;
    isWaiting = step(line);
  }
  return steps;
}

const shown = steps => steps.map(step => step.shown);
const NUMBERS = 'let a\nlet b\nlet c\nprint("start")\ninput(a)\nprint("a " + a)\ninput(b)\nprint("b " + b)\ninput(c)\nprint("c " + c)';

describe('running out of input', () => {
  test('is still an error for everyone who does not ask', () => {
    const { wasm } = compileToWasm(wrap('let x\ninput(x)'));
    expect(runWasm(wasm, { write() {} })).toEqual({ error: 'Runtime error at line 3: input(x) has no input left to read' });
  });

  test('is its own outcome for those who do, with the message to show if there is no more', () => {
    for (const [body, name] of [['let x\nprint(1)\ninput(x)', 'x'], ['let s = ""\nprint(1)\ninput(s)', 's']]) {
      let output = '';
      const result = runWasm(compileToWasm(wrap(body)).wasm, { askForInput: true, write: text => { output += text; } });
      expect(result).toEqual({ needsInput: true, error: `Runtime error at line 4: input(${name}) has no input left to read` });
      expect(output).toBe('1\n');
    }
  });

  test('other mistakes stay errors', () => {
    const { wasm } = compileToWasm(wrap('let x\ninput(x)'));
    expect(runWasm(wasm, { askForInput: true, stdin: 'abc', write() {} })).toEqual({ error: 'Runtime error at line 3: input(x) expected a number' });
    expect(runWasm(wasm, { askForInput: true, stdin: '1', write() {} })).toEqual({ error: null });
  });
});

describe('a session', () => {
  test('goes on where the program stopped, without printing anything twice', () => {
    const steps = converse(wrap(NUMBERS), '', ['1', '2', '3']);
    expect(shown(steps)).toEqual(['start\n', 'a 1\n', 'b 2\n', 'c 3\n']);
    expect(steps.map(step => step.needsInput)).toEqual([true, true, true, undefined]);
    expect(steps.at(-1).error).toBeNull();
  });

  test.each(['5', '5\n', ' 5  ', '5\r'])('uses the first input %j first, and never glues a line to it', first => {
    expect(shown(converse(wrap(NUMBERS), first, ['6', '7']))).toEqual(['start\na 5\n', 'b 6\n', 'c 7\n']);
  });

  test('several numbers on one line are read one by one', () => {
    expect(shown(converse(wrap(NUMBERS), '', ['1 2', '3 4']))).toEqual(['start\n', 'a 1\nb 2\n', 'c 3\n']);
    expect(shown(converse(wrap(NUMBERS), '', ['1 2 3']))).toEqual(['start\n', 'a 1\nb 2\nc 3\n']);
  });

  test('blank lines are skipped, like in a terminal', () => {
    expect(shown(converse(wrap(NUMBERS), '', ['', '  ', '1 2 3']))).toEqual(['start\n', '', '', 'a 1\nb 2\nc 3\n']);
  });

  test('numbers and text can be mixed', () => {
    const body = 'let n\nlet s = ""\ninput(n)\nprint(n)\ninput(s)\nprint("[" + s + "]")\ninput(n)\nprint(n)\ninput(s)\nprint("[" + s + "]")';
    expect(shown(converse(wrap(body), '', ['12 rest of line', '7', '', '  é 🚀  ']))).toEqual(
      ['', '12\n[rest of line]\n', '7\n', '', '[é 🚀  ]\n'],
    );
    expect(shown(converse(wrap(body), '12', ['a b', '7up', 'x']))).toEqual(['12\n', '[a b]\n', '7\n[up]\n']);
  });

  test('a text line over the limit is split, as with the other backends', () => {
    const body = 'let s = ""\nlet t = ""\ninput(s)\ninput(t)\nprint(t)';
    expect(shown(converse(wrap(body), '', [`${'x'.repeat(1023)}tail`]))).toEqual(['', 'tail\n']);
  });

  test('an error after an answer keeps what was printed', () => {
    const steps = converse(wrap('let i\nlet a = [1]\nprint("before")\ninput(i)\nprint("got " + i)\nprint(a[i])'), '', ['5']);
    expect(steps).toEqual([
      { shown: 'before\n', needsInput: true, error: 'Runtime error at line 5: input(i) has no input left to read' },
      { shown: 'got 5\n', error: 'Runtime error at line 7: index 5 is out of bounds for a (size 1)' },
    ]);
  });

  test('long strings and text that is cut in pieces are not repeated', () => {
    const body = 'let n\nlet s = "é"\nfor i = 0, i < 12, i++ { s = s + s }\nfor i = 0, i < 9, i++ { print(s + i) }\ninput(n)\nprint(s)\ninput(n)\nprint("end")';
    const steps = converse(wrap(body), '', ['1', '2']);
    const long = 'é'.repeat(4096);
    expect(shown(steps)).toEqual([[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `${long}${i}\n`).join(''), `${long}\n`, 'end\n']);
  });

  test('memory of an earlier run is not seen by the next', () => {
    const body = 'let a = [0, 0]\nlet w = ["", ""]\nlet n\nlet total = 0\nfor i = 0, i < 2, i++ {\ninput(n)\na[i] += n\nw[i] = w[i] + n\ntotal += 1\nprint(a[0] + "," + a[1] + "," + w[0] + w[1] + "," + total)\n}';
    expect(shown(converse(wrap(body), '', ['3', '4']))).toEqual(['', '3,0,3,1\n', '3,4,34,2\n']);
  });

  test('the output limit is for the whole run', () => {
    const body = 'let n\nlet s = "0123456789"\nwhile true {\ninput(n)\nfor i = 0, i < 40000, i++ { print(s) }\n}';
    let output = '';
    let cuts = 0;
    const stream = createOutputStream({ onText: text => { output += text; }, onCut: () => cuts++ });
    const session = createSession(compileToWasm(wrap(body)).wasm, { stdin: '1', write: stream.write });
    const lengths = [undefined, '2', '3', '4'].map(line => {
      expect(session.run(line).needsInput).toBe(true);
      stream.flush();
      return output.length;
    });
    expect(lengths).toEqual([440_000, 880_000, MAX_OUTPUT, MAX_OUTPUT]);
    expect(cuts).toBe(1);
    expect(output).toBe('0123456789\n'.repeat(100_000).slice(0, MAX_OUTPUT));
  });

  // The whole idea depends on this: with the same input, a program does the same.
  test('random programs print the same a line at a time as with all input at once', () => {
    let paused = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { source, stdin } = randomProgram(seed);
      if (!stdin || !compileToWasm(source).wasm) continue;
      const lines = stdin.split('\n');
      const all = runInBrowser(source, `${stdin}\n`);
      const steps = converse(source, '', lines);
      if (steps.length > 1) paused++;
      expect([seed, shown(steps).join(''), steps.at(-1).error ? `${steps.at(-1).error}\n` : '']).toEqual([seed, all.stdout, all.stderr]);
    }
    expect(paused).toBeGreaterThan(20);
  });

  test.skipIf(!LLI)('and the same as LLVM', () => {
    const typed = ['1 2', '', 'x'];
    const steps = converse(wrap(NUMBERS), '', typed);
    const expected = run(wrap(NUMBERS), { stdin: `${typed.join('\n')}\n` });
    expect([shown(steps).join(''), `${steps.at(-1).error}\n`]).toEqual([expected.stdout, expected.stderr]);
  });
});
