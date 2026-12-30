/** A piece of the source. 1-based, and the end is just past the last character. */
export interface SourceRange {
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
}

/** Lines of the output, as indexes starting at 0. The end is not included. */
export interface LineSpan {
  start: number;
  end: number;
}

// range is not enumerable on tokens and nodes.
export interface CompilerToken {
  type: string;
  text: string;
  line: number;
  column: number;
  readonly range: SourceRange;
}

export interface Diagnostic {
  line: number;
  column: number;
  // What to underline. endColumn is exclusive, as in Monaco.
  startColumn: number;
  endColumn: number;
  message: string;
}

// kind, loc and range are not enumerable. loc is where errors about the node are shown, when known.
// range is missing only on values the parser made up, like the 0 behind a bare return.
export interface AstNode {
  readonly kind: string;
  readonly loc?: { line: number; column: number };
  readonly range?: SourceRange;
  [field: string]: unknown;
}

export interface CompileResult {
  tokens: CompilerToken[];
  ast: AstNode | null;
  ir: string | null;
  /** The source behind each line of ir. Null for blank lines and the runtime library. */
  irLines: (SourceRange | null)[] | null;
  /** Where the runtime library is in ir: declarations at the top, definitions at the end. */
  irRuntime: LineSpan[] | null;
  c: string | null;
  cLines: (SourceRange | null)[] | null;
  cRuntime: LineSpan[] | null;
  diagnostics: Diagnostic[];
}

export function compile(source: string): CompileResult;
