import { formatIndex, formatNumber, readNumber, skipSpaces, NO_INPUT, READ } from './wasm-number.js';
import { compare, createConcat, encode, fromBytes, isLong, OutOfMemory, toReadable } from './wasm-text.js';

// Printed text is collected until there is this much of it, or this long has passed.
const FLUSH_LENGTH = 16 * 1024;
const FLUSH_MS = 50;
// How many loop steps and calls the program makes between two looks at the clock.
const STEPS_BETWEEN_LOOKS = 100;
const MAX_INPUT_TEXT = 1023;

const MSG_MEMORY = 'Runtime error: out of memory';
const MSG_CRASHED = 'Runtime error: too many function calls inside each other. The recursion never stops, or goes too deep.';

// Ends a program that did something wrong. Not an Error, so it can't be mistaken for one of ours.
class ProgramFailure {
  constructor(message) {
    this.message = message;
  }
}

class OutOfInput extends ProgramFailure {}

class Output {
  // waiting is a global of the program. While it is not 0, the program counts it down as it
  // runs and calls look when it gets there, so output is not stuck behind a long calculation.
  constructor(write, waiting) {
    this.write = write;
    this.waiting = waiting;
    this.text = '';
    this.flushed = -Infinity;
    this.counting = false;
  }

  print(line) {
    if (isLong(line)) {
      this.flush();
      this.write(toReadable(line));
      this.text = '\n';
    } else {
      this.text += `${line}\n`;
    }
    if (this.text.length >= FLUSH_LENGTH) this.flush();
    else if (!this.counting) this.count();
  }

  count() {
    this.counting = true;
    this.waiting.value = STEPS_BETWEEN_LOOKS;
  }

  look() {
    if (performance.now() - this.flushed >= FLUSH_MS) this.flush();
    if (this.text === '') this.counting = false;
    else this.count();
  }

  flush() {
    if (this.text === '') return;
    this.write(toReadable(this.text));
    this.text = ''; // only once it is written, since writing can fail when the stack is full
    this.flushed = performance.now();
  }
}

class Input {
  constructor(stdin) {
    this.bytes = encode(stdin);
    this.position = 0;
  }

  runOut({ line, name }) {
    throw new OutOfInput(`Runtime error at line ${line}: input(${name}) has no input left to read`);
  }

  // Reads like scanf("%lf")
  number({ line, name }) {
    const { status, value, position } = readNumber(this.bytes, this.position);
    this.position = position;
    if (status === READ) return value;
    if (status === NO_INPUT) this.runOut({ line, name });
    throw new ProgramFailure(`Runtime error at line ${line}: input(${name}) expected a number`);
  }

  // Reads like scanf(" %1023[^\n]"): the rest of the line, up to 1023 bytes.
  text({ line, name }) {
    const start = skipSpaces(this.bytes, this.position);
    if (start >= this.bytes.length) this.runOut({ line, name });
    const newline = this.bytes.indexOf(10, start);
    const end = Math.min(newline < 0 ? this.bytes.length : newline, start + MAX_INPUT_TEXT);
    this.position = end;
    return fromBytes(this.bytes.subarray(start, end)).split('\0')[0]; // C strings stop at a zero byte
  }
}

// The message to show for an error that is the program's fault, or null.
function explain(error) {
  if (error instanceof ProgramFailure) return error.message;
  if (error instanceof OutOfMemory) return MSG_MEMORY;
  // Browsers only differ in their wording. Firefox has its own InternalError for these.
  if (!(error instanceof RangeError || error?.name === 'InternalError')) return null;
  if (/call stack|recursion/i.test(error.message)) return MSG_CRASHED;
  if (/alloc|memory/i.test(error.message)) return MSG_MEMORY;
  return null;
}

export function runWasm(wasm, { stdin = '', write, askForInput = false }) {
  const module = wasm instanceof WebAssembly.Module ? wasm : new WebAssembly.Module(wasm);
  // places are the source positions that can fail: { line, name, size }
  const { texts, places } = JSON.parse(new TextDecoder().decode(WebAssembly.Module.customSections(module, 'zmm')[0]));

  const input = new Input(stdin);
  let output = null;
  const host = {
    print_number: x => output.print(formatNumber(x)),
    print_string: text => output.print(text),
    number_to_string: formatNumber,
    concat: createConcat(),
    compare,
    fmod: (a, b) => a % b,
    read_number: place => input.number(places[place]),
    read_string: place => input.text(places[place]),
    fail_index: (place, index) => {
      const { line, name, size } = places[place];
      throw new ProgramFailure(`Runtime error at line ${line}: index ${formatIndex(index)} is out of bounds for ${name} (size ${size})`);
    },
    fail_stack: () => {
      throw new ProgramFailure(MSG_CRASHED);
    },
    look: () => output.look()
  };

  let error = null;
  let needsInput = false;
  try {
    const instance = new WebAssembly.Instance(module, { host, text: texts.map(text => fromBytes(encode(text))) });
    output = new Output(write, instance.exports.waiting);
    instance.exports.main();
  } catch (thrown) {
    error = explain(thrown);
    if (error === null) throw thrown;
    needsInput = askForInput && thrown instanceof OutOfInput;
  }
  output?.flush();
  return needsInput ? { error, needsInput } : { error };
}

/**
 * Runs a program that can be given more input when it runs out. Nothing can pause WebAssembly
 * in every browser, so it runs from the start again with the longer input. The same input
 * always gives the same output, and what was already written is left out.
 */
export function createSession(wasm, { stdin = '', write }) {
  const module = new WebAssembly.Module(wasm);
  let written = 0;

  // line is what to add to the input, without its line end.
  const run = line => {
    if (line !== undefined) stdin += `${stdin === '' || stdin.endsWith('\n') ? '' : '\n'}${line}\n`;
    let printed = 0;
    return runWasm(module, {
      stdin,
      askForInput: true,
      write: text => {
        const end = printed + text.length;
        if (end > written) {
          write(text.slice(Math.max(written - printed, 0)));
          written = end;
        }
        printed = end;
      }
    });
  };

  return { run };
}
