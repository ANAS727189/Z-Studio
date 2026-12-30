import { useEffect, useState } from 'react';
import { compile, type CompileResult } from '@compiler/compile.js';
import type { LanguageKey } from '../lib/languages';

const DELAY_MS = 200;

// Compiles Z-- in the browser shortly after typing stops. Null for other languages.
export function useCompilation(language: LanguageKey, code: string): CompileResult | null {
  const [result, setResult] = useState<CompileResult | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setResult(language === 'zmm' ? compile(code) : null), DELAY_MS);
    return () => clearTimeout(timer);
  }, [language, code]);

  return result;
}
