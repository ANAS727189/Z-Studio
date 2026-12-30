// Prints a WebAssembly module in the text format:
// https://webassembly.github.io/spec/core/text/
// It reads the bytes that run, so what it shows cannot differ from them. The generator only
// adds what the bytes leave out: names, and which source every instruction came from.
import { compileWith } from './frontend.js';
import { WasmGenerator } from './wasm.js';
import { F64, I32, I64, NOTHING, OP, TEXT } from './wasm-binary.js';

const TYPES = { [F64]: 'f64', [I64]: 'i64', [I32]: 'i32', [TEXT]: 'externref' };
const PREFIX = 0xfc; // the first of two bytes of an instruction
const LONGEST_COMMENT = 60;

// First byte, or first two -> { name, rest }, where rest is how many fixed bytes follow.
const INSTRUCTIONS = new Map(Object.entries(OP).map(([id, bytes]) => {
  const size = bytes[0] === PREFIX ? 2 : 1;
  const name = id.replace(/^(local|global|table|memory|[if]\d\d)_/, '$1.');
  return [bytes.slice(0, size).join(), { name, rest: bytes.length - size }];
}));

class Reader {
  constructor(bytes) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.position = 0;
  }

  byte() {
    return this.bytes[this.position++];
  }

  skip(count) {
    this.position += count;
  }

  unsigned() {
    let value = 0;
    for (let scale = 1; ; scale *= 128) {
      const byte = this.byte();
      value += (byte & 127) * scale;
      if (byte < 128) return value;
    }
  }

  signed() {
    let value = 0;
    for (let shift = 0; ; ) {
      const byte = this.byte();
      value |= (byte & 127) << shift;
      shift += 7;
      if (byte < 128) return shift < 32 && byte & 64 ? value | (-1 << shift) : value;
    }
  }

  float64() {
    this.position += 8;
    return this.view.getFloat64(this.position - 8, true);
  }

  type() {
    return TYPES[this.byte()];
  }

  vector(read) {
    return Array.from({ length: this.unsigned() }, read);
  }

  name() {
    const length = this.unsigned();
    this.position += length;
    return new TextDecoder().decode(this.bytes.subarray(this.position - length, this.position));
  }

  instruction() {
    const first = this.byte();
    const { name, rest } = INSTRUCTIONS.get(first === PREFIX ? `${first},${this.byte()}` : `${first}`);
    this.skip(rest);
    return name;
  }
}

function number(value) {
  if (Object.is(value, -0)) return '-0';
  return String(value).replace('Infinity', 'inf');
}

function signature({ params, results }) {
  return (params.length ? ` (param ${params.join(' ')})` : '') + (results.length ? ` (result ${results.join(' ')})` : '');
}

function comment(text) {
  const letters = [...text.slice(0, 2 * LONGEST_COMMENT)];
  const isLong = letters.length > LONGEST_COMMENT;
  return ` ;; ${JSON.stringify(isLong ? letters.slice(0, LONGEST_COMMENT).join('') : text)}${isLong ? '...' : ''}`;
}

class Printer {
  constructor(wasm, debug) {
    this.reader = new Reader(wasm);
    this.debug = debug;
    this.lines = []; // { code, range }
    this.runtime = [];
  }

  emit(depth, code, range = null) {
    this.lines.push({ code: '  '.repeat(depth) + code, range });
  }

  // Everything print adds is library code.
  library(print) {
    const start = this.lines.length;
    print();
    this.runtime.push({ start, end: this.lines.length });
  }

  functionName(index) {
    return `$${this.debug.functionNames[index]}`;
  }

  globalName(index) {
    return `$${this.debug.globals[index].name}`;
  }

  print() {
    const { reader } = this;
    const sections = new Map();
    reader.skip(8);
    while (reader.position < reader.bytes.length) {
      const id = reader.byte();
      const size = reader.unsigned();
      sections.set(id, reader.position);
      reader.skip(size);
    }
    const section = (id, read) => {
      reader.position = sections.get(id);
      return reader.vector(read);
    };

    const types = section(1, () => {
      reader.skip(1);
      return { params: reader.vector(() => reader.type()), results: reader.vector(() => reader.type()) };
    });
    const imports = section(2, () => {
      const names = `${JSON.stringify(reader.name())} ${JSON.stringify(reader.name())}`;
      const isGlobal = reader.byte() === 3;
      if (!isGlobal) return { names, type: types[reader.unsigned()] };
      reader.skip(2);
      return { names };
    });
    const functions = imports.filter(({ type }) => type);
    const texts = imports.filter(({ type }) => !type);
    const functionTypes = section(3, () => types[reader.unsigned()]);

    const printText = (index, { names }) => {
      const { text, range } = this.debug.globals[index];
      this.emit(1, `(import ${names} (global ${this.globalName(index)} externref))${comment(text)}`, range);
    };
    const printGlobals = (from, to) => section(6, (_, i) => {
      const type = reader.type();
      reader.skip(1);
      const start = this.expression();
      const index = texts.length + i;
      if (i >= from && i < to) this.emit(1, `(global ${this.globalName(index)} (mut ${type}) (${start}))`, this.debug.globals[index].range);
    });
    const printFunctions = (from, to) => section(10, (_, i) => {
      const end = reader.unsigned() + reader.position;
      if (i >= from && i < to) this.printFunction(functions.length + i, functionTypes[i], this.debug.functions[i], end);
      reader.position = end;
    });
    const ownGlobals = this.debug.globals.length - texts.length;
    const runtimeGlobals = this.debug.globals.slice(texts.length).filter(({ range }) => range === null).length;
    const runtimeFunctions = this.debug.functions.filter(({ head }) => head === null).length;

    this.emit(0, '(module');
    this.library(() => {
      types.forEach(type => this.emit(1, `(type (func${signature(type)}))`));
      functions.forEach(({ names, type }, i) => {
        this.emit(1, `(import ${names} (func ${this.functionName(i)}${signature(type)}))`);
      });
      printText(0, texts[0]); // the empty string, which every module has
    });
    texts.slice(1).forEach((text, i) => printText(i + 1, text));
    this.library(() => {
      const limits = () => {
        reader.skip(1);
        return `${reader.unsigned()} ${reader.unsigned()}`;
      };
      section(4, () => {
        const type = reader.type();
        this.emit(1, `(table ${limits()} ${type})`);
      });
      section(5, () => this.emit(1, `(memory ${limits()})`));
      printGlobals(0, runtimeGlobals);
      section(7, () => {
        const name = JSON.stringify(reader.name());
        const isGlobal = reader.byte() === 3;
        const index = reader.unsigned();
        this.emit(1, `(export ${name} ${isGlobal ? `(global ${this.globalName(index)})` : `(func ${this.functionName(index)})`})`);
      });
      printFunctions(0, runtimeFunctions);
    });
    printGlobals(runtimeGlobals, ownGlobals);
    printFunctions(runtimeFunctions, this.debug.functions.length);
    this.emit(0, ')');

    return {
      wat: this.lines.map(line => line.code).join('\n'),
      lines: this.lines.map(line => line.range),
      runtime: this.runtime
    };
  }

  // The start value of a global: one instruction and an end.
  expression() {
    const text = this.instruction(this.reader.instruction());
    this.reader.skip(1);
    return text;
  }

  printFunction(index, { params, results }, { head, tail, locals, marks }, end) {
    const { reader } = this;
    this.emit(1, `(func ${this.functionName(index)}`, head);
    const local = (kind, type, i) => this.emit(2, `(${kind} $${locals[i].name} ${type})`, locals[i].range ?? head);
    params.forEach((type, i) => local('param', type, i));
    results.forEach(type => this.emit(2, `(result ${type})`, head));
    let count = params.length;
    reader.vector(() => {
      const repeat = reader.unsigned();
      const type = reader.type();
      for (let i = 0; i < repeat; i++) local('local', type, count++);
    });

    const code = reader.position;
    const blocks = { open: [], count: 0 }; // open has a label for each open block, or null for an if
    let mark = -1;
    while (reader.position < end - 1) {
      while (marks[mark + 1]?.start <= reader.position - code) mark++;
      const op = reader.instruction();
      const depth = 2 + blocks.open.length - (op === 'end' || op === 'else' ? 1 : 0);
      this.emit(depth, this.instruction(op, locals, blocks), marks[mark].range);
    }
    this.emit(1, ')', tail);
  }

  // An instruction with what follows it.
  instruction(op, locals, blocks) {
    const { reader } = this;
    switch (op) {
      case 'block': case 'loop': case 'if': {
        const type = reader.byte();
        const label = op === 'if' ? null : `$${op}${++blocks.count}`;
        blocks.open.push(label);
        return [op, label, type !== NOTHING && `(result ${TYPES[type]})`].filter(Boolean).join(' ');
      }
      case 'end':
        blocks.open.pop();
        return op;
      case 'br': case 'br_if': {
        const depth = reader.unsigned();
        return `${op} ${blocks.open.at(-1 - depth) ?? depth}`;
      }
      case 'call':
        return `${op} ${this.functionName(reader.unsigned())}`;
      case 'local.get': case 'local.set': case 'local.tee':
        return `${op} $${locals[reader.unsigned()].name}`;
      case 'global.get': case 'global.set': {
        const index = reader.unsigned();
        const { text } = this.debug.globals[index];
        return `${op} ${this.globalName(index)}${text && locals ? comment(text) : ''}`;
      }
      case 'i32.const':
        return `${op} ${reader.signed()}`;
      case 'f64.const':
        return `${op} ${number(reader.float64())}`;
      case 'f64.load': case 'f64.store': {
        const offset = reader.unsigned();
        return offset ? `${op} offset=${offset}` : op;
      }
      default:
        return op;
    }
  }
}

/**
 * Compiles a program to the same module as compileToWasm and returns it as text:
 * { wat, lines, runtime }, where lines has one source range (or null) per line of wat, and
 * runtime says which lines are library code. Null when the program has mistakes.
 */
export function compileToWat(source) {
  const { output } = compileWith(source, (ast, analysis) => {
    const generator = new WasmGenerator(analysis);
    const wasm = generator.visit_ProgramNode(ast);
    return new Printer(wasm, generator.debugInfo()).print();
  });
  return output;
}
