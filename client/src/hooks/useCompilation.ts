import { useEffect, useState } from 'react';
import { compile, type CompileResult } from '@compiler/compile.js';
import type { LanguageKey } from '../lib/languages';

const DELAY_MS = 200;

export type Compilation = CompileResult & { source: string };

// Compiles Z-- in the browser shortly after typing stops. Null for other languages,
// and until the current file has been compiled, so one tab never shows another's result.
export function useCompilation(language: LanguageKey, code: string, fileName: string): Compilation | null {
  const [compiled, setCompiled] = useState<{ fileName: string; result: Compilation } | null>(null);

  useEffect(() => {
    const timer = setTimeout(
      () => setCompiled(language === 'zmm' ? { fileName, result: { ...compile(code), source: code } } : null),
      DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [language, code, fileName]);

  return language === 'zmm' && compiled?.fileName === fileName ? compiled.result : null;
}
