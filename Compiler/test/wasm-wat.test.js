import { compile } from '../src/compile.js';
import { compileToWasm } from '../src/wasm.js';
import { compileToWat } from '../src/wasm-wat.js';
import { randomProgram } from './random-program.js';
import { wrap } from './helpers.js';

const textAt = (source, { line, column, endLine, endColumn }) => {
  const lines = source.split('\n').slice(line - 1, endLine);
  lines.push(lines.pop().slice(0, endColumn - 1));
  return lines.join('\n').slice(column - 1);
};

function build(body) {
  const source = wrap(body);
  const { wat, lines, runtime } = compileToWat(source);
  const own = wat.split('\n').map((code, i) => ({ code: code.trim(), range: lines[i], i }))
    .filter(({ i }) => !runtime.some(({ start, end }) => i >= start && i < end));
  // The source behind each line outside the runtime library that contains the snippet.
  const from = snippet => own.filter(({ code }) => code.includes(snippet)).map(({ range }) => range && textAt(source, range));
  return { wat, lines, runtime, from, own };
}

const EVERYTHING = `
let total = 0x10 + 5
let words = ["a", "b"]
let nums = [1, 2 + 3]
let later
fun add {
  arg = (x, y)
  let sum = x + y % 3
  let own = [1, 2]
  if sum > 3 && x != 1 { return sum } else if sum < 0 { sum = -sum } else { sum++ }
  own[1] += sum
  return own[1] & 7
}
for let i = 0, i < 3, i += 1 {
  if i == 1 { continue }
  nums[1] *= add(i, 2)
  words[0] = words[1] + i
}
while (total > 0) || !true { total -= 7; break }
input(later)
print("done " + total)`;

describe('WebAssembly as text', () => {
  test('names functions, parameters and variables, and indents blocks', () => {
    const { wat } = build('fun double {\n  arg = (n)\n  let twice = n * 2\n  return twice\n}\nlet x = 1.5\nif x > 1 { x = double(x) }');
    expect(wat).toContain([
      '  (func $fn.double',
      '    (param $n f64)',
      '    (result f64)',
      '    (local $twice f64)',
    ].join('\n'));
    expect(wat).toContain([
      '    global.get $x',
      '    f64.const 1',
      '    f64.gt',
      '    if',
      '      global.get $x',
      '      call $fn.double',
      '      global.set $x',
      '    end',
      '  )',
      ')',
    ].join('\n'));
    expect(wat).toContain('(global $x (mut f64) (f64.const 0))');
  });

  test('jumps name the block they leave', () => {
    const { wat } = build('while true { break }');
    expect(wat).toMatch(/block \$block1\n +loop \$loop2\n[^]*br_if \$block1\n +block \$block3\n +br \$block1\n +end\n +br \$loop2/);
  });

  test('shows strings and numbers as they are', () => {
    const { wat } = build('print("50% é")\nprint(0.1)\nlet a = [1, 2, 3]\na[2] = -7');
    expect(wat).toContain('global.get $text.1 ;; "50% é"\n');
    expect(wat).toContain('f64.const 0.1\n');
    expect(wat).toContain('i32.const 16\n'); // where a[2] is
  });

  test('long strings are cut in comments', () => {
    const { own } = build(`print("${'é🚀'.repeat(100)}")`);
    expect(Math.max(...own.map(({ code }) => code.length))).toBeLessThan(180);
  });

  test('brackets and blocks are balanced in random programs, and every instruction is known', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const result = compileToWat(randomProgram(seed).source);
      if (!result) continue; // some have mistakes
      const { wat, lines, runtime } = result;
      const rows = wat.split('\n');
      expect(lines).toHaveLength(rows.length);
      expect(wat).not.toMatch(/undefined|NaN|\bnull\b/);
      const count = pattern => rows.filter(row => pattern.test(row)).length;
      expect(count(/^ +(block|loop|if)\b/)).toBe(count(/^ +end$/));
      expect(runtime).toHaveLength(2);
    }
  });

  test('is null for a program with mistakes', () => {
    expect(compileToWat(wrap('print(nope)'))).toBeNull();
    expect(compileToWat('')).toBeNull();
  });

  test('works on an empty program', () => {
    expect(build('').wat).toMatch(/\(func \$main\n {2}\)\n\)$/);
  });

  test('has no effect on the module that runs', () => {
    const source = wrap(EVERYTHING);
    const before = compileToWasm(source).wasm;
    compileToWat(source);
    expect(compileToWasm(source).wasm).toEqual(before);
    expect(WebAssembly.Module.customSections(new WebAssembly.Module(before), 'name')).toHaveLength(0);
  });
});

describe('source of each line', () => {
  test('only the runtime library and the outer brackets have none', () => {
    const { own } = build(EVERYTHING);
    expect(own.filter(({ range }) => !range).map(({ code }) => code)).toEqual(['(module', ')']);
  });

  test('the ranges are the ones the syntax tree has', () => {
    const source = wrap(EVERYTHING);
    const known = new Set();
    const collect = value => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value?.kind) {
        for (const range of [value.range, ...Object.values(value.parts ?? {}).flat()]) known.add(JSON.stringify(range));
        Object.values(value).forEach(collect);
      }
    };
    collect(compile(source).ast);
    for (const range of compileToWat(source).lines) if (range) expect(known).toContain(JSON.stringify(range));
  });

  test('expressions and statements', () => {
    const { from } = build('let x = 2\nlet y = x + 5 * x\nlet a = [1, 2 + x]\na[x - 1] *= 4\ninput(y)\nprint("hi")');
    expect(from('global $y')).toEqual(['let y = x + 5 * x']);
    expect(from('f64.mul')).toEqual(['5 * x', 'a[x - 1] *= 4']);
    expect(from('f64.add')).toEqual(['x + 5 * x', '2 + x']);
    expect(from('f64.store')).toEqual(['1', '2 + x', 'a[x - 1] *= 4']);
    expect(from('call $fail_index')).toEqual(['a[x - 1]']);
    expect(from('f64.sub')).toEqual(['x - 1']);
    expect(from('call $read_number')).toEqual(['input(y)']);
    expect(from(';; "hi"')).toEqual(['"hi"', '"hi"']);
    expect(from('call $print_string')).toEqual(['print("hi")']);
    expect(from('(func $main')).toEqual(['start']);
  });

  test('functions', () => {
    const { from, own } = build('fun add {\n  arg = (first, second)\n  let sum = first + second\n  return sum\n}\nprint(add(1, 2))');
    expect(from('(func $fn.add')).toEqual(['fun add']);
    expect(from('(param $second f64)')).toEqual(['second']);
    expect(from('(local $sum f64)')).toEqual(['let sum = first + second']);
    expect(from('br $')).toEqual(['return sum']);
    expect(from('call $fn.add')).toEqual(['add(1, 2)']);
    const end = own.findIndex(({ code }) => code === ')');
    expect(textAt(wrap('fun add {\n  arg = (first, second)\n  let sum = first + second\n  return sum\n}'), own[end].range)).toBe('}');
  });

  test('loops and conditions', () => {
    const { from } = build('for let i = 0, i < 3, i += 2 {\n  print(i)\n}\nlet n = 3\nif n > 1 {\n  n = 1\n} else {\n  n = 2\n}');
    expect(from('f64.lt')).toEqual(['i < 3']);
    expect(from('br $loop')).toEqual(['i += 2']);
    expect(from('loop')[0]).toBe('for let i = 0, i < 3, i += 2');
    expect(from('else')).toEqual(['else']);
    expect(from('if').at(-1)).toBe('if n > 1');
    expect(from('end').at(-1)).toBe('}');
  });
});
