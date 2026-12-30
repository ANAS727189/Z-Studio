import { compileToWasm } from '@compiler/wasm.js';
import { createSession, type Session } from '@compiler/wasm-runtime.js';
import type { FromWorker, ToWorker } from '../utils/runInBrowser';
import { createOutputStream, type OutputStream } from '../utils/outputStream';

const NO_WEBASSEMBLY = 'Z-- programs need WebAssembly, which this browser does not have or has turned off. Updating it may help.';
const CANNOT_LOAD = 'This program is too large for your browser, or your browser is too old to run Z-- programs.';
const FAILED = 'Something went wrong while running the program. Please try again.';

// The program that is running or waiting for input.
let session: Session | null = null;
let output: OutputStream;

const send = (message: FromWorker) => postMessage(message);
const failed = (error: string): FromWorker => ({ type: 'end', error, seconds: null });

function start(code: string, stdin: string): FromWorker {
  session = null;
  if (typeof WebAssembly === 'undefined') return failed(NO_WEBASSEMBLY);

  const { wasm, diagnostics } = compileToWasm(code);
  if (!wasm) {
    return failed(diagnostics.map(d => `Error at line ${d.line}, column ${d.column}: ${d.message}`).join('\n'));
  }

  output = createOutputStream({
    onText: text => send({ type: 'output', text }),
    onCut: () => send({ type: 'cut' }),
  });
  session = createSession(wasm, { stdin, write: output.write });
  return run();
}

// Runs until the program ends or needs more input. The time is that of the whole program, since
// it runs from the start again with every line.
function run(line?: string): FromWorker {
  const startedAt = performance.now();
  try {
    const { error, needsInput } = session!.run(line);
    return { type: needsInput ? 'input' : 'end', error: error ?? '', seconds: (performance.now() - startedAt) / 1000 };
  } finally {
    output.flush();
  }
}

onmessage = ({ data }: MessageEvent<ToWorker>) => {
  try {
    send('line' in data ? run(data.line) : start(data.code, data.stdin));
  } catch (error) {
    console.error(error);
    const isRefused = error instanceof WebAssembly.CompileError;
    send(failed(isRefused ? CANNOT_LOAD : FAILED));
  }
};

send({ type: 'ready' });
