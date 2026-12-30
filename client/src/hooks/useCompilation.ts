import { useEffect, useState } from 'react';
import { compile, type CompileResult } from '@compiler/compile.js';
import type { LanguageKey } from '../lib/languages';

const DELAY_MS = 200;

export type Compilation = CompileResult & { source: string };

// Compiles Z-- in the browser shortly after typing stops. Null for other languages.
export function useCompilation(language: LanguageKey, code: string): Compilation | null {
  const [result, setResult] = useState<Compilation | null>(null);

  useEffect(() => {
    const timer = setTimeout(
      () => setResult(language === 'zmm' ? { ...compile(code), source: code } : null),
      DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [language, code]);

  return result;
}
