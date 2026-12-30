// Writes random programs that are valid, always end, and give the same output on every run.
// They lean on what is easy to get wrong: arrays local to recursive functions, early returns,
// side effects inside expressions, nan and infinity, input, and indexes out of range.

const NUMBERS = [
  '0', '1', '2', '3', '7', '10', '0.5', '0.1', '1.5', '2.25', '1234567890.5', '1234567891.5', '999999999999999',
  '1000000000000000', '0.00001', '0.0001', '4294967296', '9007199254740993', '1000000000000000000000000', '0xff', 'true', 'false'
];
const ODD_NUMBERS = ['0/0', '1/0', '-1/0', '(0 * -1)', '-0.5', '-0.999', '9223372036854775807'];
const TEXTS = ['""', '"a"', '"b"', '"ab"', '"é"', '"～"', '"🚀"', '"%s%d"', '"C:\\n"', '" "', '"0"', `"${'long '.repeat(60)}"`];
const INPUTS = ['1', '-2.5', '3abc', '0x1F', 'inf', 'nan', '1e3', 'hello world', 'é 🚀', '.5', '\n', '  ', '42\r', '1ex', '+7', 'x'.repeat(1100)];

export function randomProgram(seed) {
  let state = seed * 2654435761 % 2147483647 || 1;
  const below = n => {
    state = state * 48271 % 2147483647;
    return state % n;
  };
  const chance = percent => below(100) < percent;
  const pick = items => items[below(items.length)];
  const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));

  let names = 0;
  let scope = null;
  const riskyIndexes = chance(35);
  const usesInput = chance(40);

  // What each function takes after its depth, and what it returns.
  const functions = list(1 + below(4), i => ({
    name: `f${i}`,
    params: list(below(4), () => pick(['number', 'number', 'string'])),
    returns: pick(['number', 'number', 'string'])
  }));

  const newScope = (extra = {}) => ({
    number: ['g', 'h'], string: ['s', 't'], numbers: [['a', 4]], strings: [['w', 3]], counters: [], fn: null, loops: 0, ...extra
  });

  const index = (size, depth) => {
    if (riskyIndexes && chance(4)) return pick([() => number(depth), () => String(size), () => '-1', () => pick(ODD_NUMBERS)])();
    const counter = scope.counters.length > 0 && chance(50) ? pick(scope.counters) : String(below(size));
    return pick([
      () => String(below(size)),
      () => `${counter} & 1`,
      () => `${counter} % ${size}`,
      () => `(${counter} + 0.75) % ${size}`,
      () => '-0.5',
    ])();
  };
  const element = (arrays, depth) => {
    const [name, size] = pick(arrays);
    return `${name}[${index(size, depth)}]`;
  };
  const call = (fn, depth) => {
    const args = fn.params.map(type => (type === 'number' ? number(depth - 1) : string(depth - 1)));
    return `${fn.name}(${[scope.fn ? 'd - 1' : String(1 + below(4)), ...args].join(', ')})`;
  };
  const callable = type => functions.filter(fn => fn.returns === type);

  const step = () => {
    const target = chance(50) ? pick(scope.number) : element(scope.numbers, 0);
    return chance(50) ? `(${pick(['++', '--'])}${target})` : `(${target}${pick(['++', '--'])})`;
  };
  function number(depth) {
    if (depth <= 0) {
      return pick([
        () => pick(scope.number), () => pick(scope.number), () => element(scope.numbers, 0),
        () => pick(NUMBERS), () => (scope.counters.length ? pick(scope.counters) : '4'),
      ])();
    }
    const operator = () => pick(['+', '-', '*', '/', '%', '+', '-', '%', '&', '|', '^', '<', '>', '<=', '>=', '==', '!=', '&&', '||']);
    const calls = callable('number');
    return pick([
      () => `(${number(depth - 1)} ${operator()} ${number(depth - 1)})`,
      () => `(${number(depth - 1)} ${operator()} ${number(depth - 1)})`,
      () => `${pick(['-', '!', '+'])}${number(0)}`,
      () => (chance(30) ? `(${pick(ODD_NUMBERS)})` : number(0)),
      () => element(scope.numbers, depth - 1),
      () => (calls.length ? call(pick(calls), depth) : number(depth - 1)),
      () => `(${string(depth - 1)} ${pick(['==', '!=', '<', '>', '<=', '>='])} ${string(depth - 1)})`,
      step,
    ])();
  }
  function string(depth) {
    if (depth <= 0) return pick([() => pick(scope.string), () => element(scope.strings, 0), () => pick(TEXTS)])();
    const calls = callable('string');
    return pick([
      () => `(${string(depth - 1)} + ${string(0)})`,
      () => `(${string(depth - 1)} + ${number(depth - 1)})`,
      () => `(${number(depth - 1)} + ${string(depth - 1)})`,
      () => (calls.length ? call(pick(calls), depth) : string(depth - 1)),
      () => string(0),
    ])();
  }
  // What gets stored must not be built from two stored strings, or it could double every step.
  const stored = () => pick([
    () => pick(TEXTS), () => `${pick(TEXTS)} + ${number(1)}`, () => `${pick(scope.string)} + ${pick(['"."', '1', '"é"'])}`,
    () => pick(scope.string), () => `${number(1)} + ${pick(TEXTS)}`,
  ])();

  const literal = (type, size) => `[${list(size, () => (type === 'number' ? number(chance(30) ? 2 : 0) : stored())).join(', ')}]`;

  const returned = () => (scope.fn.returns === 'number' ? number(1) : pick([() => stored(), () => string(1)])());

  const simple = () => pick([
    () => `print(${number(3)})`,
    () => `print(${number(2)})`,
    () => `print(${string(2)})`,
    () => `${pick(scope.number)} ${pick(['=', '+=', '-=', '*=', '/=', '%='])} ${number(2)}`,
    () => `${pick(scope.string)} = ${stored()}`,
    () => `${element(scope.numbers, 1)} ${pick(['=', '+=', '-=', '*=', '/=', '%='])} ${number(2)}`,
    () => `${element(scope.strings, 1)} = ${stored()}`,
    () => `${element(scope.strings, 1)} += ${pick(['"+"', number(1)])}`,
    () => step(),
    () => call(pick(functions), 2),
    () => {
      const [name, size] = pick(scope.numbers);
      return `${name} = ${literal('number', size)}`;
    },
    () => {
      const [name, size] = pick(scope.strings);
      return `${name} = ${literal('string', size)}`;
    },
    () => (usesInput && chance(60) ? `input(${pick([...scope.number, ...scope.string])})` : `print(${string(1)})`),
  ])();

  const block = depth => list(1 + below(3), () => statement(depth)).join('\n');
  const loopBody = (depth, counter) => {
    scope.counters.push(counter);
    scope.loops++;
    const body = block(depth - 1);
    scope.loops--;
    scope.counters.pop();
    return body;
  };
  function statement(depth) {
    if (depth <= 0 || chance(45)) return simple();
    return pick([
      () => `if ${number(2)} {\n${block(depth - 1)}\n}`,
      () => `if ${number(1)} {\n${block(depth - 1)}\n}\nelse if ${number(1)} {\n${block(depth - 1)}\n}\nelse {\n${block(depth - 1)}\n}`,
      () => {
        const i = `i${names++}`;
        const start = below(3);
        const advance = pick([`${i}++`, `${i} += 1`, `${i} = ${i} + 2`]);
        return `for ${pick(['', 'let '])}${i} = ${start}, ${i} < ${start + below(5)}, ${advance} {\n${loopBody(depth, i)}\n}`;
      },
      () => {
        const i = `i${names++}`;
        return `let ${i} = ${1 + below(4)}\nwhile ${i} > 0 {\n${i}--\n${loopBody(depth, i)}\n}`;
      },
      () => (scope.loops > 0 ? `if ${number(1)} {\n${pick(['break', 'continue'])}\n}` : simple()),
      () => (scope.fn ? `if ${number(1)} {\nreturn ${returned()}\n}` : simple()),
    ])();
  }

  const define = fn => {
    const params = fn.params.map((type, i) => ({ type, name: `p${i}` }));
    const has = list(4, () => chance(60));
    const own = { number: has[0] ? ['x', 'g'] : [], string: has[1] ? ['y'] : [], numbers: has[2] ? [['b', 3]] : [], strings: has[3] ? [['v', 2]] : [] };
    const named = type => params.filter(p => p.type === type).map(p => p.name);
    const globals = newScope();
    scope = newScope({
      fn,
      number: [...new Set([...globals.number, ...own.number, ...named('number')])],
      string: [...globals.string, ...own.string, ...named('string')],
      numbers: [...globals.numbers, ...own.numbers],
      strings: [...globals.strings, ...own.strings]
    });
    const base = fn.returns === 'number' ? '1' : '"end"';
    const early = block(1); // uses the variables before anything is assigned to them
    const lines = [
      `fun ${fn.name} {`,
      `arg = (${['d', ...params.map(p => p.name)].join(', ')})`,
      `fuel -= 1`,
      `if d <= 0 || fuel < 0 { return ${base} }`,
      chance(50) ? early : '',
      ...own.number.map(name => `let ${name} = ${number(1)}`),
      ...own.string.map(name => `let ${name} = ${stored()}`),
      ...own.numbers.map(([name, size]) => `let ${name} = ${literal('number', size)}`),
      ...own.strings.map(([name, size]) => `let ${name} = ${literal('string', size)}`),
      block(2),
      block(2),
      chance(90) ? `return ${returned()}` : '',
      '}'
    ];
    return lines.join('\n');
  };

  const definitions = functions.map(define).join('\n');
  scope = newScope();
  const main = [
    'start', 'let fuel = 60', 'let g = 1', 'let h = 2.5', 'let s = "x"', 'let t = "y"',
    'let a = [1, 2, 3, 4]', 'let w = ["p", "q", "r"]', definitions,
    ...list(3 + below(5), () => statement(3)),
    'print(g + "," + h + "," + s + "," + t + "," + fuel)',
    'for z = 0, z < 4, z++ {', 'print(a[z])', '}', 'print(w[0] + w[1] + w[2])', 'end', ''
  ];
  return {
    source: main.join('\n'),
    stdin: usesInput ? list(2 + below(12), () => pick(INPUTS)).join(pick(['\n', ' ', '\n\n'])) : ''
  };
}
