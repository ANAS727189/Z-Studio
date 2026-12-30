import type { Diagnostic } from './compile.js';

export interface WasmResult {
  /** A complete WebAssembly module, or null when the program has mistakes. */
  wasm: Uint8Array<ArrayBuffer> | null;
  diagnostics: Diagnostic[];
}

/** Compiles a program to WebAssembly. Never throws for a bad program. */
export function compileToWasm(source: string): WasmResult;
