import { useState } from 'react';
import type { Compilation } from './useCompilation';

export interface CompilerStages {
  latest: Compilation | null;
  parsed: Compilation | null; // the last one with a syntax tree
  built: Compilation | null; // the last one with generated code
  isPending: boolean; // the code has changed since latest
}

// Remembers the last good result of each stage for the open file, so the compiler view
// has something to show while the program has an error.
export function useCompilerStages(compilation: Compilation | null, code: string, file: string): CompilerStages {
  const [kept, setKept] = useState<Omit<CompilerStages, 'isPending'> & { file: string }>(
    { file, latest: null, parsed: null, built: null },
  );

  if (kept.file !== file) {
    setKept({ file, latest: null, parsed: null, built: null });
  } else if (compilation && compilation !== kept.latest && compilation.source === code) {
    setKept({
      file,
      latest: compilation,
      parsed: compilation.ast ? compilation : kept.parsed,
      built: compilation.ir ? compilation : kept.built,
    });
  }

  return { ...kept, isPending: kept.latest?.source !== code };
}
