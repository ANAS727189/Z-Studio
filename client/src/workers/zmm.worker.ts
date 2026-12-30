import { compileToWasm } from '@compiler/wasm.js';
import { runWasm } from '@compiler/wasm-runtime.js';
import type { FromWorker, ToWorker } from '../utils/runInBrowser';
import { createOutputStream } from '../utils/outputStream';

const NO_WEBASSEMBLY = 'Z-- programs need WebAssembly, which this browser does not have or has turned off. Updating it may help.';
const CANNOT_LOAD = 'This program is too large for your browser, or your browser is too old to run Z-- programs.';
const FAILED = 'Something went wrong while running the program. Please try again.';

const send = (message: FromWorker) => postMessage(message);

function run({ code, stdin }: ToWorker): { error: string; seconds: number | null } {
  if (typeof WebAssembly === 'undefined') return { error: NO_WEBASSEMBLY, seconds: null };

  const { wasm, diagnostics } = compileToWasm(code);
  if (!wasm) {
    const error = diagnostics.map(d => `Error at line ${d.line}, column ${d.column}: ${d.message}`).join('\n');
    return { error, seconds: null };
  }

  const output = createOutputStream({
    onText: text => send({ type: 'output', text }),
    onCut: () => send({ type: 'cut' }),
  });
  const start = performance.now();
  try {
    const { error } = runWasm(wasm, { stdin, write: output.write });
    return { error: error ?? '', seconds: (performance.now() - start) / 1000 };
  } finally {
    output.flush();
  }
}

onmessage = ({ data }: MessageEvent<ToWorker>) => {
  try {
    send({ type: 'end', ...run(data) });
  } catch (error) {
    console.error(error);
    const isRefused = error instanceof WebAssembly.CompileError;
    send({ type: 'end', error: isRefused ? CANNOT_LOAD : FAILED, seconds: null });
  }
};

send({ type: 'ready' });
