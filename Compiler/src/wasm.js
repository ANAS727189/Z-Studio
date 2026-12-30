// PLACEHOLDER so the client can be built in parallel. Replaced by the real backend.
import { compile } from './compile.js';

export function compileToWasm(source) {
  const { diagnostics } = compile(source);
  return { wasm: diagnostics.length > 0 ? null : new TextEncoder().encode(source), diagnostics };
}
