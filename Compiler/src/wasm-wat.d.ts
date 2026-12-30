import type { LineSpan, SourceRange } from './compile.js';

export interface WatResult {
  wat: string;
  /** The source behind each line of wat. Null for the runtime library and the brackets around the module. */
  lines: (SourceRange | null)[];
  /** Where library code is: what the module imports, then its own. */
  runtime: LineSpan[];
}

/** Prints the module that compileToWasm makes for a program. Null when it has mistakes. */
export function compileToWat(source: string): WatResult | null;
