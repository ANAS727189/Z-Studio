export interface WasmRunOptions {
  /** Everything the program can read with input(). */
  stdin?: string;
  /** Called with each piece of output, in order, as the program prints it. */
  write: (text: string) => void;
  /** Report running out of input as needsInput. Otherwise it is an error like any other. */
  askForInput?: boolean;
}

export interface WasmRunResult {
  /** Null when the program finished, or the message to show. */
  error: string | null;
  /** The program ran out of input. error is then the message for when there is no more. */
  needsInput?: true;
}

/**
 * Runs a module made by compileToWasm and returns when the program ends, so call
 * it from a worker: a program that never ends never returns.
 *
 * error is null when the program finished, or the message to show, in the same words
 * the other backends use ("Runtime error at line 4: ..."). Never throws for a bad program.
 */
export function runWasm(wasm: Uint8Array<ArrayBuffer> | WebAssembly.Module, options: WasmRunOptions): WasmRunResult;

export interface Session {
  /** Starts the program or, after needsInput, continues it with another line of input. */
  run: (line?: string) => WasmRunResult;
}

/** A run that can be given more input when needsInput comes back. write never gets the same output twice. */
export function createSession(wasm: Uint8Array<ArrayBuffer>, options: Pick<WasmRunOptions, 'stdin' | 'write'>): Session;
