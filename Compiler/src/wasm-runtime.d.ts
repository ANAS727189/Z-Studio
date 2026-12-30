export interface WasmRunOptions {
  /** Everything the program can read with input(). */
  stdin?: string;
  /** Called with each piece of output, in order, as the program prints it. */
  write: (text: string) => void;
}

/**
 * Runs a module made by compileToWasm and returns when the program ends, so call
 * it from a worker: a program that never ends never returns.
 *
 * error is null when the program finished, or the message to show, in the same words
 * the other backends use ("Runtime error at line 4: ..."). Never throws for a bad program.
 */
export function runWasm(wasm: Uint8Array<ArrayBuffer>, options: WasmRunOptions): { error: string | null };
