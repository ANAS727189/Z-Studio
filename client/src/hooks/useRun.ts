import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageKey } from '../lib/languages';
import { runCode, type RunResult } from '../utils/runCode';
import { createBrowserRunner, type BrowserRunner } from '../utils/runInBrowser';

// Runs one program at a time: Z-- in the browser, where it can be stopped, and the rest on the server.
export function useRun() {
  const [result, setResult] = useState<RunResult | null>(null); // grows while a Z-- program runs
  const [running, setRunning] = useState<'browser' | 'server' | null>(null);
  const runner = useRef<BrowserRunner | null>(null);
  const stopRef = useRef(() => {});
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
    const show = (next: RunResult) => {
      if (id === latest.current) setResult(next);
    };
    const finish = (final: RunResult) => {
      show(final);
      if (id === latest.current) setRunning(null);
    };

    if (language === 'zmm') {
      setRunning('browser');
      stopRef.current = runner.current!.start(code, input, { onOutput: show, onEnd: finish }).stop;
    } else {
      setRunning('server');
      runCode(language, code, input).then(finish);
    }
  };

  const stop = useCallback(() => stopRef.current(), []);

  return { result, isRunning: running !== null, run, stop: running === 'browser' ? stop : undefined, clear };
}
