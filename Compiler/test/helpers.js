import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { compileToWasm } from '../src/wasm.js';
import { runWasm } from '../src/wasm-runtime.js';

const COMPILER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/index.js');

const has = cmd => !spawnSync(cmd, ['--version']).error;
export const LLI = [process.env.LLI, 'lli', 'lli-14'].filter(Boolean).find(has);
export const HAS_CC = has('cc');

export const wrap = body => `start\n${body}\nend\n`;

// Compiles and runs a program in this process, the way the browser does.
export function runInBrowser(source, stdin = '') {
  const { wasm, diagnostics } = compileToWasm(source);
  if (diagnostics.length > 0) {
    const errors = diagnostics.map(d => `Error at line ${d.line}, column ${d.column}: ${d.message}`).join('\n');
    return { stage: 'compile', errors, stdout: '', status: 1 };
  }
  if (!WebAssembly.validate(wasm)) throw new Error('generated WebAssembly is not valid');
  let stdout = '';
  const { error } = runWasm(wasm, { stdin, write: text => { stdout += text; } });
  return { stage: 'run', stdout, stderr: error ? `${error}\n` : '', status: error ? 1 : 0, signal: null };
}

// Compiles a program the way the server does, then runs it with one backend.
export function run(source, { stdin = '', backend = 'llvm', env } = {}) {
  if (backend === 'wasm') return runInBrowser(source, stdin);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zmm-test-'));
  try {
    const input = path.join(dir, 'in.z--');
    const out = path.join(dir, 'out');
    fs.writeFileSync(input, source);

    const compile = spawnSync('node', [COMPILER, input, out], { encoding: 'utf8', timeout: 10000 });
    if (compile.status !== 0) {
      return { stage: 'compile', errors: compile.stderr.trim(), stdout: '', status: compile.status };
    }

    const opts = { encoding: 'utf8', input: stdin, timeout: 10000, env };
    let result;
    if (backend === 'c') {
      const cc = spawnSync('cc', ['-o', `${out}.bin`, `${out}.c`, '-lm'], { encoding: 'utf8' });
      if (cc.status !== 0) throw new Error(`generated C does not compile:\n${cc.stderr}`);
      result = spawnSync(`${out}.bin`, [], opts);
    } else {
      result = spawnSync(LLI, [`${out}.ll`], opts);
    }
    return { stage: 'run', stdout: result.stdout, stderr: result.stderr, status: result.status, signal: result.signal };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
