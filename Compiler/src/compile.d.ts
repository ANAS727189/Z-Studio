export interface CompilerToken {
  type: string;
  text: string;
  line: number;
  column: number;
}

export interface Diagnostic {
  line: number;
  column: number;
  // What to underline. endColumn is exclusive, as in Monaco.
  startColumn: number;
  endColumn: number;
  message: string;
}

// kind and loc are not enumerable. loc is where the node starts, when known.
export interface AstNode {
  readonly kind: string;
  readonly loc?: { line: number; column: number };
  [field: string]: unknown;
}

export interface CompileResult {
  tokens: CompilerToken[];
  ast: AstNode | null;
  ir: string | null;
  c: string | null;
  diagnostics: Diagnostic[];
}

export function compile(source: string): CompileResult;
