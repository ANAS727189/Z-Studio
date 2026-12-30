import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageKey } from '../lib/languages';
import { runCode } from '../utils/runCode';
import { createBrowserRunner, type BrowserResult, type BrowserRunner } from '../utils/runInBrowser';

// Runs one program at a time: Z-- in the browser, where it can be stopped, and the rest on the server.
// canType is for pages that show a field when result.typing is set, and pass its text to sendInput.
export function useRun({ canType = false } = {}) {
  const [result, setResult] = useState<BrowserResult | null>(null); // grows while a Z-- program runs
  const [running, setRunning] = useState<'browser' | 'server' | null>(null);
  const runner = useRef<BrowserRunner | null>(null);
  const stopRef = useRef(() => {});
  const inputRef = useRef<(text: string, isLast?: boolean) => void>(() => {});
  const latest = useRef(0); // anything that comes from an older run is ignored

  useEffect(() => {
    const browserRunner = createBrowserRunner();
    browserRunner.load().catch(() => {}); // the first run tries again, and reports it
    runner.current = browserRunner;
    return () => browserRunner.dispose();
  }, []);

  const clear = useCallback(() => {
    latest.current++;
    stopRef.current();
    setResult(null);
    setRunning(null);
  }, []);

  const run = (language: LanguageKey, code: string, input: string) => {
    clear();
    const id = latest.current;
    const show = (next: BrowserResult) => {
      if (id === latest.current) setResult(next);
    };
    const finish = (final: BrowserResult) => {
      show(final);
      if (id === latest.current) setRunning(null);
    };

    if (language === 'zmm') {
      setRunning('browser');
      const { stop, sendInput } = runner.current!.start(code, input, { canType, onOutput: show, onEnd: finish });
      stopRef.current = stop;
      inputRef.current = sendInput;
    } else {
      setRunning('server');
      runCode(language, code, input).then(finish);
    }
  };

  const stop = useCallback(() => stopRef.current(), []);

  const sendInput = useCallback((text: string, isLast?: boolean) => inputRef.current(text, isLast), []);

  return { result, isRunning: running !== null, run, stop: running === 'browser' ? stop : undefined, sendInput, clear };
}
