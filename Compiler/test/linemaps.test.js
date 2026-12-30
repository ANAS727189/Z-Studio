import { compile } from '../src/compile.js';

// The source text a range covers. Every range the compiler maps lines to sits on one line.
function textAt(source, range) {
  if (!range) return null;
  const lines = source.split('\n');
  if (range.line === range.endLine) return lines[range.line - 1].slice(range.column - 1, range.endColumn - 1);
  return [
    lines[range.line - 1].slice(range.column - 1),
    ...lines.slice(range.line, range.endLine - 1),
    lines[range.endLine - 1].slice(0, range.endColumn - 1),
  ].join('\n');
}

function build(body) {
  const source = `start\n${body}\nend\n`;
  const result = compile(source);
  expect(result.diagnostics).toEqual([]);
  // Source text for each output line that contains the snippet.
  const find = (text, ranges) => snippet => text.split('\n')
    .flatMap((line, i) => (line.includes(snippet) ? [textAt(source, ranges[i])] : []));
  return { source, result, ir: find(result.ir, result.irLines), c: find(result.c, result.cLines) };
}

const EVERYTHING = `
// a bit of everything
let total = 0x10 + 5
let words = ["a", "b"]
let nums = [1, 2 + 3]
let later
fun add {
  arg = (x, y)
  let sum = x + y
  if sum > 3 && x != 1 {
    return sum
  } else if sum < 0 {
    sum = -sum
  }
  else {
    sum++
  }
  return
}
for let i = 0, i < 3, i += 1 {
  if i == 1 { continue }
  nums[1] *= add(i, 2)
  words[0] = words[1] + i
}
while (total > 0) || !true { total -= 7; break }
input(later)
print("done " + total)
print(nums[0]); add(1, 2)
`;

describe('ranges', () => {
  test('tokens know where they end', () => {
    const source = 'start\nlet s = "hi" + 0x1F\nlet n = 12.5; n += 1\nend';
    const { tokens } = compile(source);
    const seen = tokens.map(t => textAt(source, t.range));
    expect(seen).toEqual([
      'start', '\n', 'let', 's', '=', '"hi"', '+', '0x1F', '\n',
      'let', 'n', '=', '12.5', ';', 'n', '+=', '1', '\n', 'end',
    ]);
  });

  test('nodes cover their source, without surrounding parentheses', () => {
    const source = 'start\nlet x = (1 + 2) * -3\nif x > 1 {\n  x++\n}\n\nend';
    const { ast } = compile(source);
    const [let_, if_] = ast.statements;
    const text = node => textAt(source, node.range);
    expect(text(ast)).toBe(source);
    expect(text(let_)).toBe('let x = (1 + 2) * -3');
    expect(text(let_.expr)).toBe('(1 + 2) * -3');
    expect(text(let_.expr.left)).toBe('1 + 2');
    expect(text(let_.expr.right)).toBe('-3');
    expect(text(if_)).toBe('if x > 1 {\n  x++\n}');
    expect(text(if_.condition)).toBe('x > 1');
    expect(text(if_.then_block[0])).toBe('x++');
  });

  test('every node of a parsed program has one', () => {
    const { ast } = compile(`start\n${EVERYTHING}\nend`);
    const check = value => {
      if (Array.isArray(value)) value.forEach(check);
      else if (value?.kind) {
        // A bare return is given a 0 that is not in the source.
        if (value.kind !== 'NumberNode' || value.value !== 0) expect(value.range, value.kind).toBeDefined();
        Object.values(value).forEach(check);
      }
    };
    check(ast);
  });

  test('stay out of printed and compared trees', () => {
    const { ast, tokens } = compile('start\nprint(1)\nend');
    expect(JSON.stringify([ast, tokens])).not.toMatch(/range|parts/);
  });
});

describe('line maps', () => {
  test.each([['nothing', ''], ['everything', EVERYTHING]])('have one entry per line for %s', (_name, body) => {
    const { source, result } = build(body);
    for (const [text, ranges] of [[result.ir, result.irLines], [result.c, result.cLines]]) {
      expect(ranges).toHaveLength(text.split('\n').length);
      for (const range of ranges) if (range) expect(textAt(source, range)).not.toBe('');
    }
  });

  test('are null when the program does not compile', () => {
    expect(compile('start\nprint(b)\nend')).toMatchObject({ irLines: null, cLines: null, irRuntime: null, cRuntime: null });
  });

  test('leave only blank lines and the runtime unmapped', () => {
    const { result } = build(EVERYTHING);
    const check = (text, ranges, runtime) => text.split('\n').forEach((line, i) => {
      const isRuntime = runtime.some(r => i >= r.start && i < r.end);
      if (isRuntime || line === '') expect(ranges[i]).toBeNull();
      else expect(ranges[i], line).not.toBeNull();
    });
    check(result.ir, result.irLines, result.irRuntime);
    check(result.c, result.cLines, result.cRuntime);
  });

  test('mark where the runtime library is', () => {
    const { result } = build('print(1)');
    const cut = (text, { start, end }) => text.split('\n').slice(start, end).join('\n');
    expect(result.irRuntime).toHaveLength(2);
    expect(cut(result.ir, result.irRuntime[0])).toMatch(/^declare i32 @printf[^]*@zmm\.empty/);
    expect(cut(result.ir, result.irRuntime[1])).toContain('define void @zmm.print_number');
    expect(result.irRuntime[1].end).toBe(result.irLines.length);
    expect(result.cRuntime).toHaveLength(1);
    expect(cut(result.c, result.cRuntime[0])).toMatch(/^#include <math\.h>[^]*end of runtime ---- \*\/\n?$/);
    expect(build('let x = 1').result.irRuntime).toHaveLength(1);
  });

  test('point an instruction at its own expression', () => {
    const { ir, c } = build('let x = 2\nlet y = x + 5 * x');
    expect(ir('fmul')).toEqual(['5 * x']);
    expect(ir('fadd')[0]).toBe('x + 5 * x');
    expect(ir('load double, double* @var.x')).toEqual(['x', 'x']);
    expect(ir('double* @var.y')).toEqual(['let y = x + 5 * x']);
    expect(ir('@var.y = global')).toEqual(['let y = x + 5 * x']);
    expect(c('var_y = (')).toEqual(['let y = x + 5 * x']);
  });

  test('inside functions', () => {
    const { ir, c } = build('fun add {\n  arg = (first, second)\n  let sum = first + second\n  return sum\n}\nprint(add(1, 2))');
    expect(ir('define double @fn.add')).toEqual(['fun add']);
    expect(ir('%first.addr = alloca')).toEqual(['first']);
    expect(ir('double %arg.second, double*')).toEqual(['second']);
    expect(ir('%sum.addr = alloca')).toEqual(['let sum = first + second']);
    expect(ir('= fadd double %first')).toEqual(['first + second']);
    expect(ir('ret double')).toEqual(['return sum']);
    expect(ir('call double @fn.add')).toEqual(['add(1, 2)']);
    expect(ir('call void @zmm.print_number')).toEqual(['print(add(1, 2))']);
    expect(ir('define i32 @main')).toEqual(['start']);
    expect(ir('ret i32 0')).toEqual(['end']);
    expect(c('return var_sum;')).toEqual(['return sum']);
    expect(c('fn_add(double var_first')).toEqual(['fun add', 'fun add']);
    expect(c('double var_sum = 0.0')).toEqual(['let sum = first + second']);
    expect(c('int main')).toEqual(['start']);
  });

  test('inside loops', () => {
    const { ir, c } = build('for let i = 0, i < 3, i += 2 {\n  print(i)\n}\nlet n = 3\nwhile n > 0 { n-- }');
    expect(ir('fcmp olt double %i')).toEqual(['i < 3']);
    expect(ir('fcmp ogt double %n')).toEqual(['n > 0']);
    expect(ir('fadd double %i')).toEqual(['i += 2']);
    expect(ir('fsub double %oldval')).toEqual(['n--']);
    expect(ir('while_cond.').at(0)).toBe('while n > 0');
    expect(ir('while_cond.').at(-1)).toBe('}');
    expect(c('var_i = 0.0;')).toContain('let i = 0');
    expect(c('for (;')).toEqual(['for let i = 0, i < 3, i += 2']);
    expect(c('while (')).toEqual(['while n > 0']);
    expect(c('    zmm_print_number(var_i)')).toEqual(['print(i)']);
  });

  test('for if and else', () => {
    const { ir, c } = build('let a = 1\nif a > 0 {\n  a = 2\n} else {\n  a = 3\n}');
    expect(ir('br i1')).toContain('if a > 0');
    expect(ir('store double 3.0')).toEqual(['a = 3']);
    expect(ir('if_else').at(-1)).toBe('else');
    expect(c('if ((double)')).toEqual(['if a > 0']);
    expect(c('} else {')).toContain('else');
  });

  test('for compound assignment', () => {
    const { ir, c } = build('let x = 1\nx += 5 * x\nlet a = [1, 2 + x]\na[x - 1] *= 4');
    expect(ir('= fadd double %x')).toEqual(['x += 5 * x']);
    expect(ir('= fadd double 2')).toEqual(['2 + x']);
    expect(ir('fmul double 5')).toEqual(['5 * x']);
    expect(ir('fmul double %old')).toEqual(['a[x - 1] *= 4']);
    expect(ir('fsub')).toEqual(['x - 1']);
    expect(ir('fptosi double')[0]).toBe('a[x - 1]');
    expect(ir('store double 1.000000, double* %elem')).toEqual(['1']);
    expect(c('*slot =')).toEqual(['a[x - 1] *= 4', 'a[x - 1] *= 4']);
  });

  test('for && and ||', () => {
    const { ir } = build('let a = 1\nlet b = (a > 0 && a < 9) || !a');
    expect(ir('phi i1')).toEqual(['a > 0 && a < 9', '(a > 0 && a < 9) || !a']);
    expect(ir('fcmp ogt double %a')).toEqual(['a > 0']);
    expect(ir('fcmp olt double %a')).toEqual(['a < 9']);
    expect(ir('fcmp oeq double %a')).toEqual(['!a']);
    expect(ir('boolcond')).toContain('a < 9');
  });

  test('for strings, input and array access', () => {
    const { ir } = build('let s = "hi"\ninput(s)\nlet a = [1]\nprint(s + a[0])');
    expect(ir('c"hi')).toEqual(['"hi"']);
    expect(ir('call i8* @zmm.read_string')).toEqual(['input(s)']);
    expect(ir('call i8* @zmm.concat').at(0)).toBe('s + a[0]');
    expect(ir('fptosi double')[0]).toBe('a[0]');
    expect(ir('call void @zmm.fail_index')).toEqual(['a[0]']);
  });
});
